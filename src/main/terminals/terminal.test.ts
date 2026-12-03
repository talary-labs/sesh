import { afterEach, describe, expect, it } from 'vitest'
import { until } from '../test/until'
import { Terminal, type TerminalExit } from './terminal'

const terminals: Terminal[] = []

afterEach(() => {
  for (const terminal of terminals.splice(0)) terminal.dispose()
})

function shell(script: string): Terminal {
  const terminal = new Terminal({
    command: { file: '/bin/sh', args: ['-c', script] },
    cwd: process.cwd(),
    env: { PATH: process.env.PATH ?? '/usr/bin:/bin', TERM: 'xterm-256color' },
    cols: 80,
    rows: 24,
  })
  terminals.push(terminal)
  return terminal
}

function exitOf(terminal: Terminal): Promise<TerminalExit> {
  return terminal.exited ? Promise.resolve(terminal.exited) : new Promise((resolve) => terminal.once('exit', resolve))
}

describe.skipIf(process.platform === 'win32')('Terminal', () => {
  it('passes output to viewers and reports the exit code', async () => {
    const terminal = shell('printf hello; exit 3')
    let seen = ''
    await terminal.attach((data) => (seen += data))
    expect(await exitOf(terminal)).toEqual({ exitCode: 3 })
    await until(() => seen.includes('hello'))
  })

  it('gives a late viewer the screen so far, then only new output', async () => {
    const terminal = shell('printf "first screen"; read answer; printf " then live"; sleep 0.2')
    let early = ''
    await terminal.attach((data) => (early += data))
    await until(() => early.includes('first screen'))

    let live = ''
    const snapshot = await terminal.attach((data) => (live += data))
    expect(snapshot).toMatchObject({ cols: 80, rows: 24 })
    expect(snapshot.data).toContain('first screen')

    terminal.write('go\r')
    await until(() => live.includes('then live'))
    expect(live).not.toContain('first screen')
    await exitOf(terminal)
  })

  it('keeps the screen after the process has ended', async () => {
    const terminal = shell('printf "last words"')
    await exitOf(terminal)
    await until(async () => (await terminal.attach(() => undefined)).data.includes('last words'))
  })

  it('tells the process its new size', async () => {
    const terminal = shell('read answer; stty size')
    let seen = ''
    await terminal.attach((data) => (seen += data))
    terminal.resize(100, 40)
    terminal.write('\r')
    await until(() => seen.includes('40 100'))
    expect((await terminal.attach(() => undefined)).cols).toBe(100)
  })

  it('stops passing output to a viewer that detached', async () => {
    const terminal = shell('read answer; printf after')
    let seen = ''
    const viewer = (data: string): void => void (seen += data)
    await terminal.attach(viewer)
    terminal.detach(viewer)
    terminal.write('x\r')
    await exitOf(terminal)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(seen).not.toContain('after')
  })

  it('does not add a viewer that detached while its attach was waiting', async () => {
    const terminal = shell('read answer; printf after')
    let seen = ''
    const viewer = (data: string): void => void (seen += data)
    const attached = terminal.attach(viewer)
    terminal.detach(viewer)
    await attached
    terminal.write('x\r')
    await exitOf(terminal)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(seen).not.toContain('after')
  })

  it('reads the screen without becoming a viewer', async () => {
    const terminal = shell('printf "on screen"; read answer; printf " later"')
    await until(async () => (await terminal.snapshot()).data.includes('on screen'))
    terminal.write('\r')
    await exitOf(terminal)
    expect((await terminal.snapshot()).data).toContain('later')
  })

  it('stops all work once disposed, even if the process still writes', async () => {
    const terminal = shell('trap "" HUP TERM; i=0; while [ $i -lt 50 ]; do printf tick; sleep 0.01; i=$((i+1)); done')
    let seen = ''
    await terminal.attach((data) => (seen += data))
    await until(() => seen.includes('tick'))
    const exits: TerminalExit[] = []
    terminal.on('exit', (exit) => exits.push(exit))
    terminal.dispose()
    const after = seen
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(seen).toBe(after)
    expect(exits).toEqual([])
    expect(() => terminal.write('x')).not.toThrow()
  })

  it('ends the process on kill', async () => {
    const terminal = shell('sleep 30')
    terminal.kill()
    const exit = await exitOf(terminal)
    expect(exit.signal ?? exit.exitCode).not.toBe(0)
  })
})
