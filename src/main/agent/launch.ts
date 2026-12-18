import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { AGENT_INSTRUCTIONS } from '../agent-open/instructions'

/**
 * Files sesh keeps per sesh for the agent: its extra settings, the log its hooks append to, and what the
 * agent is told at the start of each conversation.
 */
export interface AgentFiles {
  settingsFile: string
  eventsFile: string
  instructionsFile: string
}

export interface LaunchCommand {
  file: string
  /** A string is a raw Windows command line, passed as is (needed for cmd.exe quoting). */
  args: string[] | string
}

/** What every agent command line needs. */
export interface ConversationCommandOptions {
  agentPath: string
  conversationId: string
  settingsFile: string
  platform?: NodeJS.Platform
  /** Windows command interpreter, from the ComSpec environment variable. */
  comSpec?: string
}

export function agentFilesIn(seshDir: string): AgentFiles {
  return {
    settingsFile: path.join(seshDir, 'agent-settings.json'),
    eventsFile: path.join(seshDir, 'conversation-events.jsonl'),
    instructionsFile: path.join(seshDir, 'agent-instructions.md'),
  }
}

/** The agent files of the sesh `seshId`, in its folder under `seshesDir`. */
export function seshAgentFiles(seshesDir: string, seshId: string): AgentFiles {
  return agentFilesIn(path.join(seshesDir, seshId))
}

/** Copies standard input to its output line by line with shell builtins only, so no program has to be on PATH. */
const COPY_INPUT_LINES = `while IFS= read -r line || [ -n "$line" ]; do printf '%s\\n' "$line"; done`

/** Reads the rest of standard input in large blocks, so the agent can finish writing it, and drops it. */
const DROP_INPUT = `while IFS= read -r -N 65536 _; do :; done`

/**
 * Reads the start of a tool event's input: the tool's name into `tool`, and into `extra` the id of the helper agent
 * using it, which comes before the event's name only when a helper sent it. The rest holds the tool's whole input.
 */
const READ_TOOL = `IFS= read -r -n 4096 head; extra=''; re='"tool_name": *"([A-Za-z0-9_.:-]+)"'; [[ $head =~ $re ]] && tool=\${BASH_REMATCH[1]}; base=\${head%%'"hook_event_name"'*}; re='"agent_id": *"([A-Za-z0-9_.:@-]+)"'; [[ $base =~ $re ]] && extra+=",\\"agent_id\\":\\"\${BASH_REMATCH[1]}\\""`

/**
 * For a helper agent the agent asks for, adds to `extra` its description, its name and whether it runs in the
 * background, from the first 64 KB of the tool's input, and when it started. The values stay escaped for JSON.
 */
const READ_LAUNCH = `if [[ $tool == Agent || $tool == Task ]]; then IFS= read -r -N 65536 rest; all=$head$rest; re='"description": *"(([^\\"]|[\\].)*)"'; [[ $all =~ $re ]] && extra+=",\\"description\\":\\"\${BASH_REMATCH[1]}\\""; re='"name": *"(([^\\"]|[\\].)*)"'; [[ $all =~ $re ]] && extra+=",\\"agent_name\\":\\"\${BASH_REMATCH[1]}\\""; re='"run_in_background": *true'; [[ $all =~ $re ]] && extra+=',"background":true'; printf -v at '%(%s)T' -1; extra+=",\\"at\\":$at"; fi`

/** Writes when the hook ran, in seconds, into `at`, with a shell builtin. */
const READ_TIME = `printf -v at '%(%s)T' -1`

/** Reads the helper agent's id from the start of a SubagentStop event's input into `agent`. */
const READ_AGENT_ID = `IFS= read -r -n 4096 head; re='"agent_id": *"([A-Za-z0-9_.:@-]+)"'; [[ $head =~ $re ]] && agent=\${BASH_REMATCH[1]}`

/**
 * Hook events whose whole input is kept. They are small, and say what the agent asked or answered, what it still runs
 * in the background when its turn ends, and when a helper waits for work.
 */
const COPIED_EVENTS = ['Notification', 'Stop', 'StopFailure', 'SessionEnd', 'TeammateIdle'] as const

/** Hook events kept by name only, as their input can be large (a pasted prompt). */
const NAMED_EVENTS = ['UserPromptSubmit'] as const

/** Hook events kept with their tool's name and the helper using it: the tool used, about to be used or asked for. */
const TOOL_EVENTS = ['PreToolUse', 'PermissionRequest', 'PostToolUse', 'PostToolUseFailure'] as const

interface HookCommand {
  type: 'command'
  command: string
}

/**
 * Settings passed to the agent with --settings, merged with the user's own. Its hooks append what the agent does to
 * `eventsFile`, one JSON line per event: a new conversation (such as after /clear), a turn, a tool, a question, the
 * end. With `instructionsFile`, a SessionStart hook also adds it to the context.
 */
export function agentSettings(
  eventsFile: string,
  platform: NodeJS.Platform = process.platform,
  instructionsFile?: string,
): object {
  const events = shellQuote(eventsFile, platform)
  const command = (text: string): HookCommand => ({ type: 'command', command: text })
  const copyInput = command(`${COPY_INPUT_LINES} >> ${events}`)
  const sessionStart = [copyInput]
  // The hook's own input is read to its end too, so the agent never writes it to a hook that has gone.
  if (instructionsFile) {
    sessionStart.push(command(`${COPY_INPUT_LINES} < ${shellQuote(instructionsFile, platform)}; ${DROP_INPUT}`))
  }
  const hooks: Record<string, { hooks: HookCommand[] }[]> = { SessionStart: [{ hooks: sessionStart }] }
  for (const name of TOOL_EVENTS) {
    const toolLine = `printf '{"hook_event_name":"${name}","tool_name":"%s"%s}\\n' "$tool" "$extra" >> ${events}`
    const read = name === 'PreToolUse' ? `${READ_TOOL}; ${READ_LAUNCH}` : READ_TOOL
    hooks[name] = [{ hooks: [command(`${read}; ${toolLine}; ${DROP_INPUT}`)] }]
  }
  for (const name of COPIED_EVENTS) hooks[name] = [{ hooks: [copyInput] }]
  // Kept with the helper's id only, as its input holds the helper's whole last message.
  const subagentLine = `printf '{"hook_event_name":"SubagentStop","agent_id":"%s"}\\n' "$agent" >> ${events}`
  hooks.SubagentStop = [{ hooks: [command(`${READ_AGENT_ID}; ${subagentLine}; ${DROP_INPUT}`)] }]
  // Kept with the helper's id and when it started, so a start read again after a restart keeps its time.
  const startLine = `printf '{"hook_event_name":"SubagentStart","agent_id":"%s","at":%s}\\n' "$agent" "$at" >> ${events}`
  hooks.SubagentStart = [{ hooks: [command(`${READ_AGENT_ID}; ${READ_TIME}; ${startLine}; ${DROP_INPUT}`)] }]
  for (const name of NAMED_EVENTS) {
    const line = `printf '%s\\n' '${JSON.stringify({ hook_event_name: name })}' >> ${events}`
    hooks[name] = [{ hooks: [command(`${line}; ${DROP_INPUT}`)] }]
  }
  return { hooks }
}

export function writeAgentFiles(
  files: AgentFiles,
  platform: NodeJS.Platform = process.platform,
  instructions: string = AGENT_INSTRUCTIONS,
): void {
  mkdirSync(path.dirname(files.settingsFile), { recursive: true })
  const settings = agentSettings(files.eventsFile, platform, files.instructionsFile)
  writeFileSync(files.settingsFile, JSON.stringify(settings, null, 2) + '\n', 'utf8')
  writeFileSync(files.instructionsFile, instructions, 'utf8')
  // Emptied at every launch: events of an earlier run of the sesh would replay its old conversation switches.
  writeFileSync(files.eventsFile, '')
}

/** The command line that starts a new conversation with a conversation id chosen by sesh. */
export function newConversationCommand(options: ConversationCommandOptions): LaunchCommand {
  return agentCommand(options, ['--session-id', options.conversationId, '--settings', options.settingsFile])
}

/** The command line that carries on with an earlier conversation where it left off. */
export function resumeConversationCommand(options: ConversationCommandOptions): LaunchCommand {
  return agentCommand(options, ['--resume', options.conversationId, '--settings', options.settingsFile])
}

function agentCommand(options: ConversationCommandOptions, agentArgs: string[]): LaunchCommand {
  const platform = options.platform ?? process.platform
  if (platform === 'win32' && /\.(cmd|bat)$/i.test(options.agentPath)) {
    // Batch files only run through cmd.exe. With /s, cmd strips exactly the outer quotes and keeps the inner ones.
    const inner = [options.agentPath, ...agentArgs].map(windowsQuote).join(' ')
    return { file: options.comSpec ?? 'cmd.exe', args: `/d /s /c "${inner}"` }
  }
  return { file: options.agentPath, args: agentArgs }
}

/** Quotes a path for the bash the agent runs hooks with (Git Bash on Windows, which accepts forward slashes). */
function shellQuote(file: string, platform: NodeJS.Platform): string {
  const shellPath = platform === 'win32' ? file.replaceAll('\\', '/') : file
  return `'${shellPath.replaceAll("'", `'\\''`)}'`
}

function windowsQuote(arg: string): string {
  return /[\s"&|<>^()]/.test(arg) ? `"${arg}"` : arg
}
