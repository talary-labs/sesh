import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { NO_BACKGROUND_WORK, type OpenSesh } from '../../shared/sesh'
import { appLaunch, appRequest, hostSeshesFrame, lastingExecutable, seshMemory } from './background-seshes'

describe('hostSeshesFrame', () => {
  it('describes each open sesh with its shown activity and events file', () => {
    const open: OpenSesh[] = [
      {
        sesh: {
          id: 's1',
          folder: '/work/api',
          conversationId: 'c1',
          pastConversationIds: [],
          createdAt: '',
          lastActiveAt: '',
          open: true,
          colour: 2,
          doNotDisturb: { since: 500, until: 9000 },
        },
        status: { state: 'running' },
        activity: 'question',
        background: NO_BACKGROUND_WORK,
        terminals: [],
        markdown: [],
        shownTabId: 's1',
      },
      {
        sesh: {
          id: 's2',
          folder: '/work/b',
          title: 'Ended one',
          conversationId: 'c2',
          pastConversationIds: [],
          createdAt: '',
          lastActiveAt: '',
          open: true,
        },
        status: { state: 'ended', exitCode: 0, unexpected: false },
        activity: 'done',
        background: NO_BACKGROUND_WORK,
        terminals: [],
        markdown: [],
        shownTabId: 's2',
      },
    ]
    const launch = { file: 'sesh', args: [], cwd: '/', env: {} }
    const frame = hostSeshesFrame({
      open,
      seshesDir: '/data',
      doNotDisturb: { since: 100 },
      now: 1000,
      keepAwake: false,
      claudeHome: '/c',
      launch,
      updateWaiting: true,
    })
    expect(frame.seshes).toEqual([
      {
        id: 's1',
        title: 'api',
        folder: '/work/api',
        colour: 2,
        conversationId: 'c1',
        eventsFile: path.join('/data', 's1', 'conversation-events.jsonl'),
        muted: true,
        mutedUntil: 9000,
        activity: 'question',
      },
      expect.objectContaining({ id: 's2', title: 'Ended one', activity: 'idle', muted: false }),
    ])
    expect(frame).toMatchObject({ quiet: true, updateWaiting: true, claudeHome: '/c' })
    expect(frame).not.toHaveProperty('quietUntil')
  })

  it('says a Do not disturb whose time has passed is off', () => {
    const frame = hostSeshesFrame({
      open: [],
      seshesDir: '/data',
      doNotDisturb: { since: 100, until: 900 },
      now: 1000,
      keepAwake: false,
      claudeHome: '/c',
      launch: { file: 'sesh', args: [], cwd: '/', env: {} },
      updateWaiting: false,
    })
    expect(frame).toMatchObject({ quiet: false, quietUntil: 900 })
  })

  it('keeps a sesh awake by its own choice, and every sesh by the setting', () => {
    const sesh = (id: string, keepAwake?: boolean): OpenSesh => ({
      sesh: {
        id,
        folder: '/w',
        conversationId: 'c1',
        pastConversationIds: [],
        createdAt: '',
        lastActiveAt: '',
        open: true,
        ...(keepAwake !== undefined ? { keepAwake } : {}),
      },
      status: { state: 'running' },
      activity: 'working',
      background: NO_BACKGROUND_WORK,
      terminals: [],
      markdown: [],
      shownTabId: id,
    })
    const frame = (keepAwake: boolean) =>
      hostSeshesFrame({
        open: [sesh('s1', true), sesh('s2', false), sesh('s3')],
        seshesDir: '/data',
        now: 1000,
        keepAwake,
        claudeHome: '/c',
        launch: { file: 'sesh', args: [], cwd: '/', env: {} },
        updateWaiting: false,
      }).seshes.map((s) => s.keepAwake ?? false)
    expect(frame(false)).toEqual([true, false, false])
    expect(frame(true)).toEqual([true, true, true])
  })

  it("sends a declared wait's end apart from the activity, which the host follows itself", () => {
    const wait = { until: 5000, startedAt: 1000 }
    const [sent] = hostSeshesFrame({
      open: [
        {
          sesh: {
            id: 's1',
            folder: '/w',
            conversationId: 'c1',
            pastConversationIds: [],
            createdAt: '',
            lastActiveAt: '',
            open: true,
            wait,
          },
          status: { state: 'running' },
          activity: 'idle',
          background: { ...NO_BACKGROUND_WORK, wait },
          terminals: [],
          markdown: [],
          shownTabId: 's1',
        },
      ],
      seshesDir: '/data',
      now: 1000,
      keepAwake: true,
      claudeHome: '/c',
      launch: { file: 'sesh', args: [], cwd: '/', env: {} },
      updateWaiting: false,
    }).seshes
    expect(sent).toMatchObject({ activity: 'idle', waitUntil: 5000 })
  })
})

describe('appRequest and appLaunch', () => {
  it('reads a sesh to show and a host restart from the command line', () => {
    expect(appRequest(['sesh', '.', '--show-sesh=s-1'])).toEqual({ showSesh: 's-1', restartHost: false })
    expect(appRequest(['sesh', '--restart-host', '.'])).toEqual({ restartHost: true })
    // A switch where an id should be, or anything that is not an id, is not taken.
    expect(appRequest(['sesh', '--show-sesh=--restart-host'])).toEqual({ restartHost: false })
    expect(appRequest(['sesh', '--show-sesh=../x'])).toEqual({ restartHost: false })
    expect(appRequest(['sesh', '--show-sesh', 's1'])).toEqual({ restartHost: false })
  })

  it('starts the app again without one-off requests or debugging switches', () => {
    const launch = appLaunch(
      'electron.exe',
      [
        'electron.exe',
        '--inspect=0',
        '--remote-debugging-port=0',
        'out/main/index.js',
        '--show-sesh=s1',
        '--restart-host',
      ],
      '/repo',
      { A: '1', B: undefined },
    )
    expect(launch).toEqual({ file: 'electron.exe', args: ['out/main/index.js'], cwd: '/repo', env: { A: '1' } })
  })
})

describe('seshMemory', () => {
  it('adds up the terminals of each sesh', () => {
    expect(seshMemory({ s1: 10, 's1/t1': 5, s2: 7 })).toEqual({ s1: 15, s2: 7 })
  })
})

describe('lastingExecutable', () => {
  it('runs the AppImage itself when sesh runs from one, as its mount goes when sesh quits', () => {
    const execPath = '/tmp/.mount_sesh1/sesh'
    expect(lastingExecutable(execPath, { APPIMAGE: '/home/me/Apps/sesh.AppImage' })).toBe('/home/me/Apps/sesh.AppImage')
    expect(lastingExecutable(execPath, { APPIMAGE: 'sesh.AppImage' })).toBe(execPath)
    expect(lastingExecutable(execPath, {})).toBe(execPath)
  })
})
