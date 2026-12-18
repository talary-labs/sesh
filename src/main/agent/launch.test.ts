import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { gitBash } from '../test/git-bash'
import { useTempDir } from '../test/temp-dir'
import {
  agentFilesIn,
  agentSettings,
  newConversationCommand,
  resumeConversationCommand,
  writeAgentFiles,
} from './launch'

const tempDir = useTempDir()

describe('newConversationCommand', () => {
  it('passes the chosen conversation id and the settings file', () => {
    expect(
      newConversationCommand({
        agentPath: '/home/ann/.local/bin/claude',
        conversationId: 'c0ffee00-0000-4000-8000-000000000001',
        settingsFile: '/data/sesh/seshes/s1/agent-settings.json',
        platform: 'linux',
      }),
    ).toEqual({
      file: '/home/ann/.local/bin/claude',
      args: [
        '--session-id',
        'c0ffee00-0000-4000-8000-000000000001',
        '--settings',
        '/data/sesh/seshes/s1/agent-settings.json',
      ],
    })
  })

  it('runs claude.exe directly on Windows', () => {
    const command = newConversationCommand({
      agentPath: 'C:\\Users\\Ann\\.local\\bin\\claude.exe',
      conversationId: 'id-1',
      settingsFile: 'C:\\Users\\Ann Lee\\AppData\\Roaming\\sesh\\seshes\\s1\\agent-settings.json',
      platform: 'win32',
    })
    expect(command.file).toBe('C:\\Users\\Ann\\.local\\bin\\claude.exe')
    expect(command.args).toEqual([
      '--session-id',
      'id-1',
      '--settings',
      'C:\\Users\\Ann Lee\\AppData\\Roaming\\sesh\\seshes\\s1\\agent-settings.json',
    ])
  })

  it('runs claude.cmd through cmd.exe on Windows, quoting paths with spaces', () => {
    const command = newConversationCommand({
      agentPath: 'C:\\Users\\Ann Lee\\AppData\\Roaming\\npm\\claude.cmd',
      conversationId: 'id-1',
      settingsFile: 'C:\\Users\\Ann Lee\\AppData\\Roaming\\sesh\\seshes\\s1\\agent-settings.json',
      platform: 'win32',
      comSpec: 'C:\\Windows\\system32\\cmd.exe',
    })
    expect(command).toEqual({
      file: 'C:\\Windows\\system32\\cmd.exe',
      args:
        '/d /s /c ""C:\\Users\\Ann Lee\\AppData\\Roaming\\npm\\claude.cmd" --session-id id-1 --settings ' +
        '"C:\\Users\\Ann Lee\\AppData\\Roaming\\sesh\\seshes\\s1\\agent-settings.json""',
    })
  })
})

describe('resumeConversationCommand', () => {
  it('resumes the conversation with the same settings file', () => {
    expect(
      resumeConversationCommand({
        agentPath: '/home/ann/.local/bin/claude',
        conversationId: 'id-1',
        settingsFile: '/data/sesh/seshes/s1/agent-settings.json',
        platform: 'linux',
      }),
    ).toEqual({
      file: '/home/ann/.local/bin/claude',
      args: ['--resume', 'id-1', '--settings', '/data/sesh/seshes/s1/agent-settings.json'],
    })
  })

  it('runs claude.cmd through cmd.exe on Windows', () => {
    const command = resumeConversationCommand({
      agentPath: 'C:\\npm\\claude.cmd',
      conversationId: 'id-1',
      settingsFile: 'C:\\Users\\Ann Lee\\agent-settings.json',
      platform: 'win32',
    })
    expect(command).toEqual({
      file: 'cmd.exe',
      args: '/d /s /c "C:\\npm\\claude.cmd --resume id-1 --settings "C:\\Users\\Ann Lee\\agent-settings.json""',
    })
  })
})

describe('agentSettings', () => {
  const copyLines = `while IFS= read -r line || [ -n "$line" ]; do printf '%s\\n' "$line"; done`

  it('adds a SessionStart hook that appends the hook input as one line to the events file', () => {
    expect(agentSettings('/data/sesh/seshes/s1/conversation-events.jsonl', 'linux')).toMatchObject({
      hooks: {
        SessionStart: [
          {
            hooks: [{ type: 'command', command: `${copyLines} >> '/data/sesh/seshes/s1/conversation-events.jsonl'` }],
          },
        ],
      },
    })
  })

  it('uses forward slashes on Windows, where hooks run in Git Bash', () => {
    const settings = agentSettings('C:\\Users\\Ann Lee\\sesh\\conversation-events.jsonl', 'win32')
    expect(hookCommand(settings)).toContain(">> 'C:/Users/Ann Lee/sesh/conversation-events.jsonl'")
  })

  it('prints the instructions file from a second hook when given', () => {
    const settings = agentSettings('/data/s1/events.jsonl', 'linux', '/data/s1/agent-instructions.md')
    expect(settings).toMatchObject({
      hooks: {
        SessionStart: [
          {
            hooks: [
              { type: 'command', command: `${copyLines} >> '/data/s1/events.jsonl'` },
              {
                type: 'command',
                command: `${copyLines} < '/data/s1/agent-instructions.md'; while IFS= read -r -N 65536 _; do :; done`,
              },
            ],
          },
        ],
      },
    })
  })

  it('appends every activity event to the events file', () => {
    const settings = agentSettings('/data/s1/events.jsonl', 'linux') as { hooks: Record<string, unknown> }
    expect(Object.keys(settings.hooks).sort()).toEqual(
      [
        'Notification',
        'PermissionRequest',
        'PostToolUse',
        'PostToolUseFailure',
        'PreToolUse',
        'SessionEnd',
        'SessionStart',
        'Stop',
        'StopFailure',
        'SubagentStart',
        'SubagentStop',
        'TeammateIdle',
        'UserPromptSubmit',
      ].sort(),
    )
    expect(JSON.stringify(settings).match(/>> '\/data\/s1\/events.jsonl'/g)).toHaveLength(13)
  })

  it('quotes single quotes in the path safely', () => {
    const settings = agentSettings("/home/o'brien/events.jsonl", 'linux')
    expect(JSON.stringify(settings)).toContain(String.raw`'/home/o'\\''brien/events.jsonl'`)
  })
})

describe.skipIf(!gitBash())('the SessionStart hook in bash', () => {
  it('appends each input line to the events file without any program on PATH', () => {
    const eventsFile = path.join(tempDir(), 'conversation-events.jsonl')
    const command = hookCommand(agentSettings(eventsFile))
    const bash = gitBash() ?? 'bash'
    execFileSync(bash, ['-c', command], { input: '{"session_id":"c1"}', env: { PATH: '' } })
    execFileSync(bash, ['-c', command], { input: '{"session_id":"c2"}\n', env: { PATH: '' } })
    expect(readFileSync(eventsFile, 'utf8')).toBe('{"session_id":"c1"}\n{"session_id":"c2"}\n')
  })

  it('prints the instructions file and reads its own input to the end, without any program on PATH', () => {
    const instructionsFile = path.join(tempDir(), 'agent-instructions.md')
    writeFileSync(instructionsFile, 'Open pages with sesh-open.\nNot as links.')
    const settings = agentSettings(path.join(tempDir(), 'events.jsonl'), process.platform, instructionsFile)
    const hooks = (settings as { hooks: { SessionStart: [{ hooks: { command: string }[] }] } }).hooks.SessionStart[0]
    const output = execFileSync(gitBash() ?? 'bash', ['-c', hooks.hooks[1]?.command ?? ''], {
      // More than a pipe holds: writing it fails unless the hook reads it.
      input: JSON.stringify({ session_id: 'c1', padding: 'x'.repeat(1_000_000) }),
      env: { PATH: '' },
      encoding: 'utf8',
    })
    expect(output).toBe('Open pages with sesh-open.\nNot as links.\n')
  })
})

describe.skipIf(!gitBash())('the activity hooks in bash', () => {
  function runHook(event: string, input: string): string {
    const eventsFile = path.join(tempDir(), 'conversation-events.jsonl')
    rmSync(eventsFile, { force: true })
    const settings = agentSettings(eventsFile) as { hooks: Record<string, [{ hooks: [{ command: string }] }]> }
    const command = settings.hooks[event]?.[0].hooks[0].command ?? ''
    execFileSync(gitBash() ?? 'bash', ['-c', command], { input, env: { PATH: '' } })
    return readFileSync(eventsFile, 'utf8')
  }

  it('keeps only the tool name of PreToolUse, without any program on PATH', () => {
    const input = JSON.stringify({ session_id: 'c1', hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' })
    expect(runHook('PreToolUse', input + 'x'.repeat(100_000))).toBe(
      '{"hook_event_name":"PreToolUse","tool_name":"AskUserQuestion"}\n',
    )
  })

  it('keeps only the tool name of PermissionRequest', () => {
    const input = JSON.stringify({
      hook_event_name: 'PermissionRequest',
      tool_name: 'Bash',
      tool_input: { command: 'ls' },
    })
    expect(runHook('PermissionRequest', input)).toBe('{"hook_event_name":"PermissionRequest","tool_name":"Bash"}\n')
  })

  it('keeps the id of the helper agent using a tool, and nothing that only looks like one', () => {
    const fromHelper = JSON.stringify({
      session_id: 'c1',
      agent_id: 'host@sesh-team',
      hook_event_name: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'ls' },
    })
    expect(runHook('PostToolUse', fromHelper + 'x'.repeat(100_000))).toBe(
      '{"hook_event_name":"PostToolUse","tool_name":"Bash","agent_id":"host@sesh-team"}\n',
    )
    const fromAgent = JSON.stringify({
      session_id: 'c1',
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { agent_id: 'fake', command: 'ls' },
    })
    expect(runHook('PreToolUse', fromAgent)).toBe('{"hook_event_name":"PreToolUse","tool_name":"Bash"}\n')
  })

  it('keeps the description and name of a helper agent asked for in the background', () => {
    const input = JSON.stringify({
      session_id: 'c1',
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: {
        description: 'Build the "host" change',
        prompt: 'Say {"name": "not this"} and ' + 'x'.repeat(20_000),
        subagent_type: 'general-purpose',
        name: 'host',
        run_in_background: true,
      },
    })
    const line = runHook('PreToolUse', input + 'y'.repeat(100_000))
    expect(JSON.parse(line)).toEqual({
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      description: 'Build the "host" change',
      agent_name: 'host',
      background: true,
      at: expect.closeTo(Date.now() / 1000, -2) as number,
    })
  })

  it('keeps the id of a helper agent that starts, and when', () => {
    const input = JSON.stringify({
      session_id: 'c1',
      hook_event_name: 'SubagentStart',
      agent_id: 'a7',
      agent_type: 'x',
    })
    expect(JSON.parse(runHook('SubagentStart', input))).toEqual({
      hook_event_name: 'SubagentStart',
      agent_id: 'a7',
      at: expect.closeTo(Date.now() / 1000, -2) as number,
    })
  })

  it("keeps only the helper agent's id of SubagentStop", () => {
    const input = JSON.stringify({
      session_id: 'c1',
      hook_event_name: 'SubagentStop',
      agent_id: 'a7f3c2e9b1d4',
      agent_type: 'general-purpose',
      last_assistant_message: 'x'.repeat(100_000),
    })
    expect(runHook('SubagentStop', input)).toBe('{"hook_event_name":"SubagentStop","agent_id":"a7f3c2e9b1d4"}\n')
  })

  it('keeps only the name of events whose input can be large', () => {
    expect(runHook('UserPromptSubmit', JSON.stringify({ prompt: 'a long paste' }))).toBe(
      '{"hook_event_name":"UserPromptSubmit"}\n',
    )
  })

  it('keeps the whole input of a Stop', () => {
    const input = JSON.stringify({ hook_event_name: 'Stop', last_assistant_message: 'Done.' })
    expect(runHook('Stop', input)).toBe(input + '\n')
  })
})

describe('writeAgentFiles', () => {
  it('writes the settings file, the instructions and an empty events file', () => {
    const files = agentFilesIn(path.join(tempDir(), 'seshes', 's1'))
    writeAgentFiles(files, 'linux')
    expect(JSON.parse(readFileSync(files.settingsFile, 'utf8'))).toEqual(
      agentSettings(files.eventsFile, 'linux', files.instructionsFile),
    )
    expect(readFileSync(files.eventsFile, 'utf8')).toBe('')
    expect(readFileSync(files.instructionsFile, 'utf8')).toContain('sesh-open <address>')
  })

  it('writes the instructions it is given', () => {
    const files = agentFilesIn(path.join(tempDir(), 'seshes', 's1'))
    writeAgentFiles(files, 'linux', 'Open pages in chrome.')
    expect(readFileSync(files.instructionsFile, 'utf8')).toBe('Open pages in chrome.')
  })

  it('empties the events file of an earlier run', () => {
    const files = agentFilesIn(path.join(tempDir(), 'seshes', 's1'))
    writeAgentFiles(files, 'linux')
    writeFileSync(files.eventsFile, '{"session_id":"old"}\n')
    writeAgentFiles(files, 'linux')
    expect(readFileSync(files.eventsFile, 'utf8')).toBe('')
  })
})

function hookCommand(settings: object): string {
  return (settings as { hooks: { SessionStart: [{ hooks: [{ command: string }] }] } }).hooks.SessionStart[0].hooks[0]
    .command
}
