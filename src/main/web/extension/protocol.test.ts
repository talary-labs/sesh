import { describe, expect, it } from 'vitest'
import { FrameReader, MAX_FRAME_BYTES, frame, parseExtensionMessage } from './protocol'

describe('native messaging frames', () => {
  it('reads back messages written as frames, however the bytes are split', () => {
    const bytes = Buffer.concat([frame({ type: 'sync' }), frame({ type: 'close-tab', tabId: 7 })])
    const reader = new FrameReader()
    const read = [
      ...reader.push(bytes.subarray(0, 3)),
      ...reader.push(bytes.subarray(3, 13)),
      ...reader.push(bytes.subarray(13)),
    ]
    expect(read).toEqual([{ type: 'sync' }, { type: 'close-tab', tabId: 7 }])
  })

  it('writes the length little endian, as browsers do', () => {
    expect(frame('é').subarray(0, 4)).toEqual(Buffer.from([4, 0, 0, 0]))
  })

  it('refuses a frame longer than the limit, and skips one that is not JSON', () => {
    const long = Buffer.alloc(4)
    long.writeUInt32LE(MAX_FRAME_BYTES + 1)
    expect(() => new FrameReader().push(long)).toThrow(/too long/)
    const notJson = Buffer.concat([Buffer.from([3, 0, 0, 0]), Buffer.from('{{{'), frame(1)])
    expect(new FrameReader().push(notJson)).toEqual([1])
  })
})

describe('parseExtensionMessage', () => {
  const tab = { id: 3, title: 'Board', url: 'https://miro.com/', active: true, groupId: 9, lastAccessed: 5 }
  const group = { id: 9, title: 'support', color: 'blue', collapsed: true }

  it('takes a hello, every window with its tabs and groups, and what came of opening a page', () => {
    expect(parseExtensionMessage({ type: 'hello', version: 1, browser: 'edge', instance: 'a1b2c3d4' })).toEqual({
      type: 'hello',
      version: 1,
      browser: 'edge',
      instance: 'a1b2c3d4',
    })
    const windows = [{ id: 1, focused: true, tabs: [tab, { ...tab, id: 4, groupId: -1 }], groups: [group] }]
    expect(parseExtensionMessage({ type: 'tabs', windows })).toEqual({ type: 'tabs', windows, skipped: 0 })
    expect(parseExtensionMessage({ type: 'opened', requestId: 1, windowId: 1, tabId: 3, groupId: 9 })).toEqual({
      type: 'opened',
      requestId: 1,
      windowId: 1,
      tabId: 3,
      groupId: 9,
    })
    expect(parseExtensionMessage({ type: 'open-failed', requestId: 1 })).toEqual({ type: 'open-failed', requestId: 1 })
  })

  it('leaves out only the windows, tabs and groups it cannot read, counting them, so the rest of a report still counts', () => {
    const window = { id: 1, focused: true, tabs: [tab], groups: [group] }
    const parsed = parseExtensionMessage({
      type: 'tabs',
      windows: [
        { ...window, tabs: [tab, { ...tab, id: -1 }, { ...tab, id: 5, groupId: -2 }], groups: [group, { id: 'x' }] },
        { ...window, id: -1 },
        { ...window, id: 2, groups: undefined },
      ],
    })
    expect(parsed).toEqual({ type: 'tabs', windows: [window], skipped: 5 })
  })

  it('reads a group sent without collapsed as open', () => {
    const windows = [{ id: 1, focused: true, tabs: [tab], groups: [{ id: 9, title: 'support', color: 'blue' }] }]
    const parsed = parseExtensionMessage({ type: 'tabs', windows })
    expect(parsed?.type === 'tabs' && parsed.windows[0]?.groups[0]?.collapsed).toBe(false)
  })

  it('takes a move to a sesh and what came of putting a tab in a group', () => {
    expect(parseExtensionMessage({ type: 'move-tab', tabId: 3, seshId: 'abc' })).toEqual({
      type: 'move-tab',
      tabId: 3,
      seshId: 'abc',
    })
    expect(parseExtensionMessage({ type: 'grouped', requestId: 2, groupId: 9 })).toEqual({
      type: 'grouped',
      requestId: 2,
      groupId: 9,
    })
    expect(parseExtensionMessage({ type: 'group-failed', requestId: 2 })).toEqual({
      type: 'group-failed',
      requestId: 2,
    })
    expect(parseExtensionMessage({ type: 'restored', requestId: 3, windowId: 4, groupId: 5 })).toEqual({
      type: 'restored',
      requestId: 3,
      windowId: 4,
      groupId: 5,
    })
    expect(parseExtensionMessage({ type: 'restore-failed', requestId: 3 })).toEqual({
      type: 'restore-failed',
      requestId: 3,
    })
    expect(parseExtensionMessage({ type: 'restored', requestId: 3, windowId: -4, groupId: 5 })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'move-tab', tabId: 3, seshId: '' })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'move-tab', tabId: 3, seshId: 'x'.repeat(101) })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'move-tab', tabId: -1, seshId: 'abc' })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'grouped', requestId: 2, groupId: 'x' })).toBeUndefined()
  })

  it('refuses anything malformed, cuts overlong titles and addresses, and greys an unknown colour', () => {
    const window = { id: 1, focused: true, tabs: [tab], groups: [group] }
    expect(
      parseExtensionMessage({ type: 'hello', version: 1, browser: 'firefox', instance: 'a1b2c3d4' }),
    ).toBeUndefined()
    expect(parseExtensionMessage({ type: 'hello', version: 1, browser: 'edge', instance: 'a:b' })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'hello', version: 1, browser: 'edge' })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'tabs', windows: {} })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'opened', requestId: 1, windowId: 1, tabId: 'x', groupId: 9 })).toBeUndefined()
    expect(parseExtensionMessage({ type: 'page', html: '<p>' })).toBeUndefined()
    const parsed = parseExtensionMessage({
      type: 'tabs',
      windows: [
        {
          ...window,
          tabs: [{ ...tab, title: 'x'.repeat(5000), url: 'y'.repeat(9000) }],
          groups: [{ ...group, color: 'gold' }],
        },
      ],
    })
    const read = parsed?.type === 'tabs' ? parsed.windows[0] : undefined
    expect([read?.tabs[0]?.title.length, read?.tabs[0]?.url.length, read?.groups[0]?.color]).toEqual([
      1000,
      8000,
      'grey',
    ])
  })
})
