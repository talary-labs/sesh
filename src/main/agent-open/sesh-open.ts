// The `sesh-open` command, run by sesh's own executable in Node mode from the scripts sesh puts on a sesh's PATH.
import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'
import { connect } from 'node:net'
import { PIPE_VARIABLE, runSeshOpen, TOKEN_VARIABLE } from './client'
import { parseAnswer, type OpenAnswer, type OpenRequest } from './protocol'

/** Opening a page can wait for the browser to show its window. */
const ANSWER_TIMEOUT_MS = 30_000
/** Telling the page in view can wait for the user to say yes, which sesh gives up on after two minutes. */
const THIS_PAGE_TIMEOUT_MS = 150_000

function ask(pipe: string, request: OpenRequest): Promise<OpenAnswer> {
  return new Promise((resolve, reject) => {
    let received = ''
    const socket = connect(pipe)
    socket.setEncoding('utf8')
    socket.setTimeout(request.kind === 'this-page' ? THIS_PAGE_TIMEOUT_MS : ANSWER_TIMEOUT_MS, () =>
      socket.destroy(new Error('sesh did not answer in time')),
    )
    socket.on('connect', () => socket.write(JSON.stringify(request) + '\n'))
    socket.on('data', (chunk: string) => (received += chunk))
    socket.on('error', reject)
    socket.on('close', () => {
      const answer = parseAnswer(received.split('\n')[0] ?? '')
      if (answer) resolve(answer)
      else reject(new Error('sesh gave no answer'))
    })
  })
}

/**
 * Opens an address in the default browser, or a file in its program. Leaves out BROWSER, which may name this command,
 * and the variables that make sesh's executable run as Node or reach sesh.
 */
function openNormally(target: string): Promise<void> {
  const {
    BROWSER: _browser,
    ELECTRON_RUN_AS_NODE: _node,
    [PIPE_VARIABLE]: _pipe,
    [TOKEN_VARIABLE]: _token,
    ...env
  } = process.env
  const [file, args] =
    process.platform === 'win32'
      ? ['rundll32.exe', ['url.dll,FileProtocolHandler', target]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [target]]
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { env, detached: true, stdio: 'ignore' })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}

function isFile(filePath: string): boolean {
  try {
    return statSync(filePath).isFile()
  } catch {
    return false
  }
}

void runSeshOpen(process.argv.slice(2), {
  env: process.env,
  cwd: process.cwd(),
  isFile,
  ask,
  openNormally,
  print: (text) => process.stdout.write(text + '\n'),
  printError: (text) => process.stderr.write(text + '\n'),
}).then((code) => {
  process.exitCode = code
})
