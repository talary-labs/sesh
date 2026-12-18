import { describe, expect, it } from 'vitest'
import {
  MAX_WRITE_LENGTH,
  hostDoNotDisturb,
  parseAppFrame,
  parseHostFrame,
  parseTerminalList,
  type AppFrame,
  type HostFrame,
  type HostSesh,
  type SeshesFrame,
} from './protocol'
import { appProof, hostDecision, hostProof, proofMatches } from './handshake'
import { LineReader, pieces } from './line-reader'

const json = (value: unknown): string => JSON.stringify(value)

describe('parseAppFrame', () => {
  it('takes every frame an app sends, as sent', () => {
    const frames: AppFrame[] = [
      { t: 'hello', protocol: 1, nonce: 'a'.repeat(64), proof: 'b'.repeat(64) },
      { t: 'stop' },
      { t: 'list', id: 1 },
      {
        t: 'start',
        id: 2,
        tabId: 's1/t1',
        command: { file: 'cmd.exe', args: '/d /s /c "claude"' },
        cwd: 'C:\\work',
        env: { PATH: 'x' },
        cols: 80,
        rows: 24,
        busyUnknown: true,
        meta: { shell: 'Git Bash' },
      },
      {
        t: 'start',
        id: 3,
        tabId: 's1',
        command: { file: '/bin/claude', args: ['--resume', 'c1'] },
        cwd: '/w',
        env: {},
      },
      { t: 'attach', id: 4, tabId: 's1', viewId: 'v1' },
      { t: 'detach', viewId: 'v1' },
      { t: 'write', tabId: 's1', data: '\x1b[A' },
      { t: 'resize', tabId: 's1', cols: 100, rows: 40 },
      { t: 'snapshot', id: 5, tabId: 's1' },
      { t: 'busy', id: 6, tabId: 's1' },
      { t: 'shells', id: 7, tabId: 's1' },
      { t: 'close', tabId: 's1' },
      {
        t: 'seshes',
        seshes: [
          {
            id: 's1',
            title: 'Fix',
            folder: '/w',
            colour: 1,
            conversationId: 'c1',
            eventsFile: '/e.jsonl',
            muted: true,
            mutedUntil: 1_800_000_000_000,
            activity: 'background',
            keepAwake: true,
            waitUntil: 1_800_000_000_000,
          },
        ],
        quiet: true,
        quietUntil: 1_800_000_000_000,
        claudeHome: '/claude',
        launch: { file: 'sesh.exe', args: ['.'], cwd: '/', env: { A: '1' } },
        updateWaiting: false,
      },
      { t: 'missed', id: 7 },
      { t: 'tray', item: 'stop-sesh', seshId: 's1' },
    ]
    for (const frame of frames) expect(parseAppFrame(json(frame))).toEqual(frame)
  })

  it('refuses frames of the wrong shape or size', () => {
    const start = { t: 'start', id: 1, tabId: 's1', command: { file: 'sh', args: [] }, cwd: '/w', env: {} }
    for (const bad of [
      'not json',
      '[1]',
      json({ t: 'run', command: 'rm -rf /' }),
      json({ t: 'hello', protocol: '1', nonce: 'a'.repeat(64), proof: 'b'.repeat(64) }),
      json({ t: 'hello', protocol: 1, nonce: 'a'.repeat(64), proof: 'not hex' }),
      json({ t: 'hello', protocol: 1, token: 'the token itself' }),
      json({ t: 'write', tabId: 's1', data: 'x'.repeat(MAX_WRITE_LENGTH + 1) }),
      json({ t: 'list', id: 1.5 }),
      json({ ...start, command: { file: '', args: [] } }),
      json({ ...start, command: { file: 'sh', args: [1] } }),
      json({ ...start, env: { PATH: 3 } }),
      json({ ...start, cols: 0 }),
      json({ ...start, meta: { shell: 'x'.repeat(500) } }),
      json({ ...start, tabId: '' }),
      json({ t: 'resize', tabId: 's1', cols: 5000, rows: 10 }),
      json({ t: 'write', tabId: 's1', data: 5 }),
      json({ t: 'attach', id: 1, tabId: 's1' }),
      json({ t: 'tray', item: 'format-disk' }),
      json({ t: 'seshes', seshes: [{ id: 's1' }], quiet: false, claudeHome: '/c', updateWaiting: false }),
      json({
        t: 'seshes',
        seshes: [],
        quiet: true,
        quietUntil: 'soon',
        claudeHome: '/c',
        updateWaiting: false,
        launch: { file: 'sesh', args: [], cwd: '/', env: {} },
      }),
      json({
        t: 'seshes',
        seshes: [],
        quiet: false,
        claudeHome: '/c',
        updateWaiting: false,
        launch: { file: '', args: [], cwd: '/', env: {} },
      }),
    ]) {
      expect(parseAppFrame(bad), bad).toBeUndefined()
    }
  })
})

describe('parseHostFrame', () => {
  it('takes every frame a host sends', () => {
    const frames: HostFrame[] = [
      { t: 'challenge', nonce: 'c'.repeat(64) },
      { t: 'welcome', protocol: 1, build: 'b', pid: 42, running: 2, proof: 'd'.repeat(64) },
      { t: 'reply', id: 1, ok: true, value: [1] },
      { t: 'reply', id: 2, ok: false, error: 'no' },
      { t: 'output', viewId: 'v1', data: 'text' },
      { t: 'exit', tabId: 's1', exitCode: 1, signal: 9 },
      { t: 'exit', tabId: 's1', exitCode: 0 },
      { t: 'exit', tabId: 's1', exitCode: 1, stopped: true },
      { t: 'usage', bytes: { s1: 1024, 's1/t1': 0 } },
      { t: 'command', name: 'show', seshId: 's1' },
      { t: 'command', name: 'quit' },
    ]
    for (const frame of frames) expect(parseHostFrame(json(frame))).toEqual(frame)
  })

  it('refuses anything else', () => {
    for (const bad of [
      json({ t: 'welcome', protocol: 1, build: 'b', pid: 42, running: 0 }),
      json({ t: 'challenge', nonce: 'short' }),
      json({ t: 'reply', id: 1, ok: false }),
      json({ t: 'exit', tabId: 's1', exitCode: 'x' }),
      json({ t: 'output', viewId: '', data: '' }),
      json({ t: 'usage', bytes: { s1: -1 } }),
      json({ t: 'command', name: 'format-disk' }),
    ]) {
      expect(parseHostFrame(bad), bad).toBeUndefined()
    }
  })
})

describe('parseTerminalList', () => {
  it('takes a list of terminals and refuses anything else', () => {
    expect(
      parseTerminalList([
        { tabId: 's1', meta: {} },
        { tabId: 's2', meta: { shell: 'sh' }, exit: { exitCode: 0 } },
      ]),
    ).toEqual([
      { tabId: 's1', meta: {} },
      { tabId: 's2', meta: { shell: 'sh' }, exit: { exitCode: 0 } },
    ])
    expect(parseTerminalList({})).toBeUndefined()
    expect(parseTerminalList([{ tabId: 's1' }])).toBeUndefined()
    expect(parseTerminalList([{ tabId: 's1', meta: {}, exit: {} }])).toBeUndefined()
  })
})

describe('LineReader', () => {
  it('hands on whole lines across chunks and stops at a line that is too long', () => {
    const lines: string[] = []
    let tooLong = 0
    const reader = new LineReader(
      (line) => lines.push(line),
      () => tooLong++,
      10,
    )
    reader.push('ab')
    reader.push('c\nde\nf')
    expect(lines).toEqual(['abc', 'de'])
    reader.push('ghijklmnopq')
    expect(tooLong).toBe(1)
    expect(lines).toEqual(['abc', 'de'])
    reader.push('\nmore\n')
    expect(lines).toEqual(['abc', 'de'])
  })
})

describe('proofs', () => {
  it('prove the token for one nonce and one side only', () => {
    const nonce = 'e'.repeat(64)
    expect(proofMatches(appProof('token', nonce), appProof('token', nonce))).toBe(true)
    expect(proofMatches(appProof('token', nonce), appProof('other', nonce))).toBe(false)
    expect(proofMatches(appProof('token', nonce), appProof('token', 'f'.repeat(64)))).toBe(false)
    expect(proofMatches(appProof('token', nonce), hostProof('token', nonce))).toBe(false)
    expect(proofMatches(appProof('token', nonce), 'short')).toBe(false)
  })
})

describe('pieces', () => {
  it('splits long text without breaking a character in two', () => {
    expect(pieces('abcdef', 4)).toEqual(['abcd', 'ef'])
    expect(pieces('', 4)).toEqual([])
    expect(pieces('abc\u{1F600}x', 4)).toEqual(['abc', '\u{1F600}x'])
    expect(pieces('x'.repeat(MAX_WRITE_LENGTH + 1))).toHaveLength(2)
  })
})

describe('hostDecision', () => {
  const ours = { protocol: 2, build: 'new' }

  it('uses a host that matches, busy or not', () => {
    expect(hostDecision(ours, { protocol: 2, build: 'new' }, 0)).toBe('use')
    expect(hostDecision(ours, { protocol: 2, build: 'new' }, 3)).toBe('use')
  })

  it('replaces an idle host that does not match', () => {
    expect(hostDecision(ours, { protocol: 2, build: 'old' }, 0)).toBe('replace')
    expect(hostDecision(ours, { protocol: 1, build: 'old' }, 0)).toBe('replace')
  })

  it('keeps using a busy host of another build that speaks the same protocol, and asks about one that does not', () => {
    expect(hostDecision(ours, { protocol: 2, build: 'old' }, 1)).toBe('use')
    expect(hostDecision(ours, { protocol: 1, build: 'old' }, 1)).toBe('ask')
  })
})

describe('hostDoNotDisturb', () => {
  const sesh = (muted: boolean, mutedUntil?: number): HostSesh => ({
    id: 's1',
    title: 'Fix',
    folder: '/w',
    conversationId: 'c1',
    eventsFile: '/e.jsonl',
    muted,
    ...(mutedUntil === undefined ? {} : { mutedUntil }),
    activity: 'idle',
  })
  const frame = (quiet: boolean, quietUntil?: number): SeshesFrame => ({
    t: 'seshes',
    seshes: [],
    quiet,
    ...(quietUntil === undefined ? {} : { quietUntil }),
    claudeHome: '/c',
    launch: { file: 'sesh', args: [], cwd: '/', env: {} },
    updateWaiting: false,
  })

  it('is on for all seshes or for the sesh itself, until its end time passes', () => {
    expect(hostDoNotDisturb(frame(false), sesh(false), 1000)).toBe(false)
    expect(hostDoNotDisturb(undefined, sesh(false), 1000)).toBe(false)
    expect(hostDoNotDisturb(frame(true), sesh(false), 1000)).toBe(true)
    expect(hostDoNotDisturb(frame(true, 2000), sesh(false), 1000)).toBe(true)
    expect(hostDoNotDisturb(frame(true, 2000), sesh(false), 2000)).toBe(false)
    expect(hostDoNotDisturb(frame(false), sesh(true), 1000)).toBe(true)
    expect(hostDoNotDisturb(frame(false), sesh(true, 1500), 1000)).toBe(true)
    expect(hostDoNotDisturb(frame(false), sesh(true, 1500), 1500)).toBe(false)
    expect(hostDoNotDisturb(frame(true, 900), sesh(true, 1500), 1000)).toBe(true)
  })
})
