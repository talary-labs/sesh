import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import type { Workspace } from './workspace'
import { WorkspaceStore } from './workspace-store'

const tempDir = useTempDir()

const workspace: Workspace = {
  shownSeshId: 's2',
  seshes: [
    {
      id: 's1',
      conversationId: 'c1',
      kept: true,
      ended: false,
      shownTab: 2,
      terminals: [{ number: 2, shellId: 'cmd', openedAt: 1000 }],
      markdown: [],
    },
    {
      id: 's2',
      conversationId: 'c2',
      kept: false,
      ended: false,
      shownTab: { markdown: 1 },
      terminals: [],
      markdown: [{ number: 1, path: '/work/plan.md', openedAt: 2000 }],
    },
  ],
  floating: [{ tabId: 's1/t2', bounds: { x: 10, y: 20, width: 300, height: 200 }, maximised: false, floating: true }],
  web: [
    {
      id: 'w1',
      seshId: 's1',
      browser: 'edge',
      address: 'https://example.com/',
      handle: '1234',
      pid: 9,
      openedAt: 3000,
      bounds: { x: 0, y: 0, width: 800, height: 600 },
    },
  ],
}

describe('WorkspaceStore', () => {
  it('starts empty and keeps what was open across restarts', () => {
    const dir = tempDir()
    expect(new WorkspaceStore(dir, vi.fn()).get()).toEqual({ seshes: [], floating: [], web: [] })
    new WorkspaceStore(dir, vi.fn()).set(workspace)
    expect(new WorkspaceStore(dir, vi.fn()).get()).toEqual(workspace)
  })

  it('keeps the splits, and leaves out one it cannot read', () => {
    const dir = tempDir()
    const split = {
      id: 'split-1',
      seshIds: ['s1', 's2'],
      layout: 'tiled',
      rowShares: [0.6, 0.4],
      columnShares: [[1], [1]],
    }
    const float = {
      splitId: 'split-1',
      bounds: { x: 10, y: 20, width: 900, height: 500 },
      maximised: false,
      floating: true,
    }
    writeFileSync(
      path.join(dir, 'workspace.json'),
      JSON.stringify({
        version: 1,
        workspace: {
          ...workspace,
          splits: [split, { seshIds: ['s1'], layout: 'columns' }, { seshIds: ['a', 'b'], layout: 'grid' }, 7],
          floatingSplits: [float, { splitId: 'split-1', bounds: { x: 0, y: 0, width: -1, height: 5 } }, 'x'],
        },
      }),
    )
    const kept = new WorkspaceStore(dir, vi.fn()).get()
    expect(kept.splits).toEqual([split])
    expect(kept.floatingSplits).toEqual([float])
  })

  it('leaves out entries it cannot read and keeps the rest', () => {
    const dir = tempDir()
    const file = path.join(dir, 'workspace.json')
    writeFileSync(
      file,
      JSON.stringify({
        version: 1,
        workspace: {
          ...workspace,
          seshes: [...workspace.seshes, { id: 3 }],
          floating: [...workspace.floating, { tabId: 'x', bounds: { x: 0, y: 0, width: -1, height: 5 } }],
          web: [...workspace.web, { id: 'w2', seshId: 's1' }],
        },
      }),
    )
    const report = vi.fn()
    expect(new WorkspaceStore(dir, report).get()).toEqual(workspace)
    expect(report).not.toHaveBeenCalled()
    const kept = JSON.parse(readFileSync(file, 'utf8')) as { workspace: { seshes: unknown[] } }
    expect(kept.workspace.seshes).toHaveLength(3)
  })

  it('keeps which sesh each browser tab group and extension window is, and drops keys it cannot read', () => {
    const dir = tempDir()
    const file = path.join(dir, 'workspace.json')
    const window = { id: 'w', seshId: 's1', browser: 'edge', address: 'https://a/' }
    const saved = {
      ...workspace,
      web: [
        { ...window, extensionWindow: 'a1b2c3d4:17' },
        { ...window, id: 'v', extensionWindow: 'edge:x' },
      ],
      groups: [
        { key: 'a1b2c3d4:5', seshId: 's1' },
        { key: 'bad', seshId: 's1' },
        { key: 'a1b2c3d4:6' },
        {
          key: 'a1b2c3d4:7',
          seshId: 's1',
          browser: 'edge',
          windowKey: 'a1b2c3d4:17',
          tabs: [
            { address: 'https://a/', title: 'A' },
            { address: 'javascript:x', title: 'B' },
            { address: 'http://c/' },
          ],
          seenAt: 9,
        },
        { key: 'a1b2c3d4:8', seshId: 's1', browser: 'firefox', windowKey: 'a1b2c3d4:17', tabs: [] },
      ],
    }
    writeFileSync(file, JSON.stringify({ version: 1, workspace: saved }))
    const read = new WorkspaceStore(dir, vi.fn()).get()
    expect(read.web.map(({ extensionWindow }) => extensionWindow)).toEqual(['a1b2c3d4:17', undefined])
    expect(read.groups).toEqual([
      { key: 'a1b2c3d4:5', seshId: 's1' },
      {
        key: 'a1b2c3d4:7',
        seshId: 's1',
        browser: 'edge',
        windowKey: 'a1b2c3d4:17',
        tabs: [
          { address: 'https://a/', title: 'A' },
          { address: 'http://c/', title: '' },
        ],
        seenAt: 9,
      },
      { key: 'a1b2c3d4:8', seshId: 's1' },
    ])
  })

  it('drops a web window handle that is not a number', () => {
    const dir = tempDir()
    const window = workspace.web[0]
    writeFileSync(
      path.join(dir, 'workspace.json'),
      JSON.stringify({ version: 1, workspace: { ...workspace, web: [{ ...window, handle: 'abc' }] } }),
    )
    const read = new WorkspaceStore(dir, vi.fn()).get().web[0]
    expect(read).not.toHaveProperty('handle')
    expect(read).not.toHaveProperty('pid')
  })

  it("keeps a web window's browser, and reads a missing or unknown one as Edge", () => {
    const dir = tempDir()
    const window = workspace.web[0]
    const file = path.join(dir, 'workspace.json')
    writeFileSync(
      file,
      JSON.stringify({ version: 1, workspace: { ...workspace, web: [{ ...window, browser: 'brave' }] } }),
    )
    expect(new WorkspaceStore(dir, vi.fn()).get().web[0]?.browser).toBe('brave')
    writeFileSync(
      file,
      JSON.stringify({ version: 1, workspace: { ...workspace, web: [{ ...window, browser: 'lynx' }] } }),
    )
    expect(new WorkspaceStore(dir, vi.fn()).get().web[0]?.browser).toBe('edge')
    const { browser: _browser, ...older } = { ...window, browser: 'edge' }
    writeFileSync(file, JSON.stringify({ version: 1, workspace: { ...workspace, web: [older] } }))
    expect(new WorkspaceStore(dir, vi.fn()).get().web[0]?.browser).toBe('edge')
  })

  it('reads a file saved before Markdown tabs existed, and leaves out Markdown tabs it cannot read', () => {
    const dir = tempDir()
    const [first] = workspace.seshes
    if (!first) throw new Error('no sesh')
    const { markdown: _markdown, ...older } = first
    writeFileSync(
      path.join(dir, 'workspace.json'),
      JSON.stringify({
        version: 1,
        workspace: {
          seshes: [
            older,
            { ...older, id: 's3', shownTab: { markdown: 'x' }, markdown: [{ number: 1 }, { path: 'p' }] },
          ],
          floating: [],
          web: [],
        },
      }),
    )
    expect(new WorkspaceStore(dir, vi.fn()).get().seshes).toEqual([
      { ...older, markdown: [] },
      { ...older, id: 's3', shownTab: 'conversation', markdown: [] },
    ])
  })
})
