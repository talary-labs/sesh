#!/usr/bin/env node
// A stand-in for Claude Code in tests. Select it with SESH_CLAUDE_PATH.
//
// It prints the conversation id it was given, echoes what is typed and answers each line. It runs the SessionStart
// hooks from its --settings file the way Claude Code does: at start, and with a new conversation id on /clear.
// Every input it receives is appended as a JSON line to SESH_FAKE_AGENT_LOG, if set, so tests can check what reached
// the agent.
//
// With CLAUDE_CONFIG_DIR set, it keeps a transcript as Claude Code does: a user and an assistant record for each line
// it answers. `--resume <id>` carries on with that conversation's transcript and prints its earlier messages.
//
// `/rename <name>` writes `<claude home>/sessions/<pid>.json` with a name the user gave, as Claude Code does, and no
// transcript. The file is removed again when the agent exits on its own.
//
// What a SessionStart hook prints is what Claude Code adds to the conversation's context; it is logged as a `context`
// entry.
//
// Alt+V (or Ctrl+V) is logged as an `image-paste`, the key Claude Code reads as "paste the clipboard image".
//
// Commands: /clear, /title <text> and /rename <name> (both need CLAUDE_CONFIG_DIR), /flood <lines>,
// /stream <lines> <ms between lines>, /link, /named-link (a link shown as other text), /run <bash command line> (run
// as Claude Code's Bash tool would, printing its output and exit code), /hook <event> [JSON fields] (runs that
// event's hooks), /later <ms> <line> (answers the line that much later, as if typed then), /background (starts a
// shell that keeps running, as a background command does), /background-end (ends it), /screen <file> (clears the
// screen and shows the file's text in its place, with no prompt after it), /exit [after seconds], /crash.

import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const PASTE_START = '\x1b[200~'
const PASTE_END = '\x1b[201~'

const settingsFile = argValue('--settings')
const resumedId = argValue('--resume')
let conversationId = resumedId ?? argValue('--session-id') ?? randomUUID()
/** Where an earlier transcript of a resumed conversation was found; written to from then on. */
let resumedTranscript = resumedId ? findTranscript(resumedId) : undefined
let line = ''
/** The shell started by /background, while it runs. */
let backgroundShell
/** A paste that has not all arrived yet: the terminal can give one paste to the agent in several pieces. */
let pasting

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index === -1 ? undefined : process.argv[index + 1]
}

function log(entry) {
  const file = process.env.SESH_FAKE_AGENT_LOG
  if (file) appendFileSync(file, JSON.stringify({ conversationId, ...entry }) + '\n')
}

function print(text) {
  process.stdout.write(text.replaceAll('\n', '\r\n'))
}

function transcriptPath() {
  if (resumedTranscript) return resumedTranscript
  const home = process.env.CLAUDE_CONFIG_DIR
  return home ? path.join(home, 'projects', process.cwd().replace(/[^a-zA-Z0-9]/g, '-'), `${conversationId}.jsonl`) : ''
}

/** Looks for a conversation's transcript in every project folder, as Claude Code does on --resume. */
function findTranscript(id) {
  const projects = process.env.CLAUDE_CONFIG_DIR ? path.join(process.env.CLAUDE_CONFIG_DIR, 'projects') : ''
  if (!projects || !existsSync(projects)) return undefined
  return readdirSync(projects)
    .map((key) => path.join(projects, key, `${id}.jsonl`))
    .find((file) => existsSync(file))
}

function sessionFile(home) {
  return path.join(home, 'sessions', `${process.pid}.json`)
}

function appendRecord(record) {
  const file = transcriptPath()
  if (!file) return
  mkdirSync(path.dirname(file), { recursive: true })
  appendFileSync(file, JSON.stringify({ sessionId: conversationId, ...record }) + '\n')
}

/** Records a line and its answer in the transcript, as the user and assistant messages Claude Code writes. */
function recordExchange(text, reply) {
  const base = { cwd: process.cwd(), isSidechain: false, timestamp: new Date().toISOString() }
  appendRecord({ ...base, type: 'user', message: { role: 'user', content: text } })
  appendRecord({ ...base, type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: reply }] } })
}

/** The messages typed earlier in a resumed conversation. */
function earlierPrompts() {
  if (!resumedTranscript) return []
  return readFileSync(resumedTranscript, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((text) => JSON.parse(text))
    .filter((record) => record.type === 'user' && typeof record.message?.content === 'string')
    .map((record) => record.message.content)
}

function runSessionStartHooks(source) {
  runHooks('SessionStart', { source })
}

/** The commands of the hooks for `event` in the --settings file, and the input Claude Code gives them plus `fields`. */
function hooksFor(event, fields) {
  if (!settingsFile) return { commands: [], input: '' }
  const settings = JSON.parse(readFileSync(settingsFile, 'utf8'))
  const input = JSON.stringify({
    session_id: conversationId,
    transcript_path: transcriptPath(),
    cwd: process.cwd(),
    hook_event_name: event,
    ...fields,
  })
  const commands = (settings.hooks?.[event] ?? []).flatMap((group) => (group.hooks ?? []).map((hook) => hook.command))
  return { commands, input }
}

function logContext(output) {
  if (output.trim()) log({ type: 'context', text: output })
}

/** Runs the hooks for `event`, one after the other. */
function runHooks(event, fields) {
  const { commands, input } = hooksFor(event, fields)
  for (const command of commands) logContext(runHook(command, input))
}

/** Runs the SessionStart hooks of the agent's start all at once, as Claude Code runs the hooks of one event. */
async function runStartHooks(source) {
  const { commands, input } = hooksFor('SessionStart', { source })
  const outputs = await Promise.all(commands.map((command) => startHook(command, input)))
  outputs.forEach(logContext)
}

/** A hook's output, once it has ended, without holding up the hooks beside it. */
function startHook(command, input) {
  return new Promise((resolve, reject) => {
    const run = spawn(hookShell(), ['-c', command])
    let output = ''
    let errors = ''
    run.stdout.setEncoding('utf8').on('data', (text) => (output += text))
    run.stderr.setEncoding('utf8').on('data', (text) => (errors += text))
    // A hook that ends before reading its input is fine.
    run.stdin.on('error', () => undefined)
    run.stdin.end(input)
    run.on('error', reject)
    run.on('close', (status, signal) => {
      if (status === 0) resolve(output)
      else reject(new Error(`hook failed with ${status ?? signal}: ${errors}`))
    })
  })
}

/**
 * A hook's output. A hook that ends before reading its input is fine, as with Claude Code, though writing the input
 * then fails with EPIPE.
 */
function runHook(command, input) {
  const run = spawnSync(hookShell(), ['-c', command], { input, encoding: 'utf8' })
  if (run.error && run.error.code !== 'EPIPE') throw run.error
  if (run.status !== 0) throw new Error(`hook failed with ${run.status ?? run.signal}: ${run.stderr}`)
  return run.stdout ?? ''
}

// Claude Code runs hooks and commands in Git Bash on Windows, not in whatever `bash` comes first on PATH (often WSL's).
let foundHookShell
function hookShell() {
  foundHookShell ??= findHookShell()
  return foundHookShell
}

function findHookShell() {
  if (process.platform !== 'win32') return 'bash'
  if (process.env.CLAUDE_CODE_GIT_BASH_PATH) return process.env.CLAUDE_CODE_GIT_BASH_PATH
  const git = execFileSync('where.exe', ['git'], { encoding: 'utf8' }).split(/\r?\n/)[0].trim()
  // git.exe is in cmd, bin or mingw64\bin of the Git folder, and bash.exe in its bin.
  for (let dir = path.dirname(git); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const bash = path.join(dir, 'bin', 'bash.exe')
    if (existsSync(bash)) return bash
  }
  throw new Error(`no Git Bash next to ${git}`)
}

function prompt() {
  print('\n> ')
}

function answer(text) {
  log({ type: 'line', text })
  const [command, ...rest] = text.trim().split(' ')
  const argument = rest.join(' ')
  switch (command) {
    case '/exit':
      print('\nBye\n')
      setTimeout(() => process.exit(0), Number(argument || 0) * 1000)
      break
    case '/crash':
      print('\nSomething went wrong\n')
      process.exit(3)
      break
    case '/clear':
      conversationId = randomUUID()
      resumedTranscript = undefined
      runSessionStartHooks('clear')
      print(`\nconversation ${conversationId}`)
      break
    case '/title': {
      const file = transcriptPath()
      if (!file) {
        print('\n/title needs CLAUDE_CONFIG_DIR')
        break
      }
      appendRecord({ type: 'ai-title', aiTitle: argument })
      print(`\ntitle ${argument}`)
      break
    }
    case '/rename': {
      const home = process.env.CLAUDE_CONFIG_DIR
      if (!home) {
        print('\n/rename needs CLAUDE_CONFIG_DIR')
        break
      }
      const file = sessionFile(home)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(
        file,
        JSON.stringify({ pid: process.pid, sessionId: conversationId, name: argument, nameSource: 'user' }),
      )
      process.on('exit', () => rmSync(file, { force: true }))
      print(`\nrenamed ${argument}`)
      break
    }
    case '/flood':
      for (let i = 1; i <= Number(argument); i++) print(`\nflood line ${i}`)
      break
    case '/stream': {
      // Writes one line at a time, like an agent writing a long reply, and prompts again once done.
      const [count, intervalMs] = rest.map(Number)
      let written = 0
      const timer = setInterval(() => {
        print(`\nstream line ${++written}`)
        if (written < count) return
        clearInterval(timer)
        prompt()
      }, intervalMs)
      return
    }
    case '/run': {
      const run = spawnSync(hookShell(), ['-c', argument], { encoding: 'utf8' })
      print(`
${run.stdout}${run.stderr}exit ${run.status}`)
      break
    }
    case '/later': {
      const [ms, ...line] = rest
      setTimeout(() => answer(line.join(' ')), Number(ms))
      print(`\nlater ${line.join(' ')}`)
      break
    }
    case '/hook': {
      // `/hook <event> [JSON fields]`, such as `/hook PreToolUse {"tool_name":"AskUserQuestion"}`.
      const [event, ...json] = rest
      runHooks(event, json.length > 0 ? JSON.parse(json.join(' ')) : {})
      print(`\nhook ${event}`)
      break
    }
    case '/background':
      // The trailing `:` keeps bash from handing its process over to sleep, so a shell stays in the process tree.
      backgroundShell = spawn(hookShell(), ['-c', 'sleep 600; :'], { stdio: 'ignore' })
      print(`\nbackground started ${backgroundShell.pid}`)
      break
    case '/background-end':
      backgroundShell?.kill()
      backgroundShell = undefined
      print('\nbackground ended')
      break
    case '/screen':
      print(`\x1b[2J\x1b[3J\x1b[H${readFileSync(argument, 'utf8').trimEnd()}`)
      return
    case '/link':
      print('\nSee https://example.com/docs for more')
      break
    case '/named-link':
      print('\nRead \x1b]8;;https://example.com/named\x07the guide\x1b]8;;\x07 next')
      break
    default:
      recordExchange(text, `You said: ${text}`)
      print(`\nYou said: ${text}`)
  }
  prompt()
}

function onInput(data) {
  // Claude Code's image paste key: Alt+V on Windows, Ctrl+V elsewhere.
  if (data === 'v' || data === '') {
    log({ type: 'image-paste', keys: data === '' ? 'ctrl+v' : 'alt+v' })
    print('[image paste]')
    return
  }
  if (pasting !== undefined) {
    data = pasting + data
    pasting = undefined
  }
  if (data.length > 1 && (data.startsWith(PASTE_START) || PASTE_START.startsWith(data))) {
    const end = data.indexOf(PASTE_END)
    if (end === -1) {
      pasting = data
      return
    }
    const text = data.slice(PASTE_START.length, end)
    log({ type: 'paste', text })
    print(`[pasted ${text.split(/\r\n|\r|\n/).length} lines]`)
    const rest = data.slice(end + PASTE_END.length)
    if (rest) onInput(rest)
    return
  }
  for (const char of data) {
    if (char === '\x03') {
      log({ type: 'interrupt' })
      line = ''
      print('\nInterrupted')
      prompt()
    } else if (char === '\x1b' && data === '\x1b') {
      log({ type: 'escape' })
      print('[Escape]')
    } else if (char === '\r') {
      const text = line
      line = ''
      answer(text)
    } else if (char === '\x7f') {
      if (line !== '') {
        line = line.slice(0, -1)
        print('\b \b')
      }
    } else if (char >= ' ') {
      line += char
      print(char)
    }
  }
}

process.stdout.on('resize', () => log({ type: 'resize', cols: process.stdout.columns, rows: process.stdout.rows }))
process.stdin.setRawMode(true)
process.stdin.setEncoding('utf8')

if (resumedId && !resumedTranscript) {
  print(`No conversation found with session ID: ${resumedId}\n`)
  process.exit(1)
}
await runStartHooks(resumedId ? 'resume' : 'startup')
// Read from here on, so what is typed while the hooks run waits for them.
process.stdin.on('data', onInput)
// Like Claude Code, ask the terminal for bracketed paste, so a pasted block arrives marked as one paste.
process.stdout.write('\x1b[?2004h')
print(`Fake Claude Code\nconversation ${conversationId}\ncwd ${process.cwd()}\n`)
if (resumedId)
  print(
    `resumed ${resumedId}\n${earlierPrompts()
      .map((text) => `earlier: ${text}\n`)
      .join('')}`,
  )
prompt()
