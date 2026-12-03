import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { defaultPanels } from '../../shared/list-panels'
import { DEFAULT_LIST_LAYOUT, HIDDEN_SIZE_MAX, HIDDEN_SIZE_MIN, LIST_WIDTH_MAX } from '../../shared/sesh-list'
import { useTempDir } from '../test/temp-dir'
import { ListLayoutStore } from './list-layout-store'

const tempDir = useTempDir()

describe('ListLayoutStore', () => {
  it('starts with the default layout and keeps changes across restarts', () => {
    const dir = tempDir()
    const store = new ListLayoutStore(dir, vi.fn())
    expect(store.get()).toEqual(DEFAULT_LIST_LAYOUT)
    store.update({
      collapsedFolders: ['/work/archive-repo', '/work/archive-repo'],
      width: 5000,
      hiddenFolders: ['C:/Work/Archive-Repo/', 'c:\\work\\archive-repo'],
      hiddenEntries: ['s1', 'c1', 's1'],
    })
    expect(new ListLayoutStore(dir, vi.fn()).get()).toEqual({
      width: LIST_WIDTH_MAX,
      hidden: false,
      collapsed: false,
      collapsedFolders: ['/work/archive-repo'],
      hiddenFolders: ['c:\\work\\archive-repo'],
      hiddenEntries: ['s1', 'c1'],
      panels: defaultPanels(),
      hiddenExpanded: false,
      hiddenSize: 0.4,
    })
  })

  it('keeps whether the list is collapsed across restarts', () => {
    const dir = tempDir()
    new ListLayoutStore(dir, vi.fn()).update({ collapsed: true })
    expect(new ListLayoutStore(dir, vi.fn()).get()).toEqual({ ...DEFAULT_LIST_LAYOUT, collapsed: true })
  })

  it('keeps whether Hidden is expanded and its share across restarts, bringing a share into range', () => {
    const dir = tempDir()
    const store = new ListLayoutStore(dir, vi.fn())
    store.update({ hiddenExpanded: true, hiddenSize: 0.6 })
    expect(new ListLayoutStore(dir, vi.fn()).get()).toMatchObject({ hiddenExpanded: true, hiddenSize: 0.6 })
    expect(store.update({ hiddenSize: 3 }).hiddenSize).toBe(HIDDEN_SIZE_MAX)
    expect(store.update({ hiddenSize: -1 }).hiddenSize).toBe(HIDDEN_SIZE_MIN)
    expect(store.update({ hiddenSize: Number.NaN }).hiddenSize).toBe(DEFAULT_LIST_LAYOUT.hiddenSize)

    writeFileSync(
      path.join(dir, 'list-layout.json'),
      JSON.stringify({ version: 1, layout: { hiddenExpanded: 'yes', hiddenSize: 'big', hidden: true } }),
    )
    expect(new ListLayoutStore(dir, vi.fn()).get()).toEqual({ ...DEFAULT_LIST_LAYOUT, hidden: true })
  })

  it('keeps the panels across restarts and fills in a panel the saved file misses', () => {
    const dir = tempDir()
    const store = new ListLayoutStore(dir, vi.fn())
    const panels = [
      { panels: ['active' as const], shown: 'active' as const, size: 0.4 },
      { panels: ['pinned' as const, 'folders' as const], shown: 'pinned' as const, size: 0.6 },
    ]
    store.update({ panels })
    expect(new ListLayoutStore(dir, vi.fn()).get().panels).toEqual(panels)

    writeFileSync(
      path.join(dir, 'list-layout.json'),
      JSON.stringify({ version: 1, layout: { panels: [{ panels: ['folders', 'mystery'], size: 1 }] } }),
    )
    expect(new ListLayoutStore(dir, vi.fn()).get().panels.map((place) => place.panels)).toEqual([
      ['active'],
      ['folders'],
      ['pinned'],
    ])
  })

  it('fills in what a saved file leaves out or cannot use', () => {
    const dir = tempDir()
    writeFileSync(
      path.join(dir, 'list-layout.json'),
      JSON.stringify({ version: 1, layout: { hidden: true, width: 'wide', extra: 1 } }),
    )
    expect(new ListLayoutStore(dir, vi.fn()).get()).toEqual({ ...DEFAULT_LIST_LAYOUT, hidden: true })
  })

  it('loads a file saved before anything could be hidden, before panels or before the Hidden title, with the defaults', () => {
    const dir = tempDir()
    writeFileSync(
      path.join(dir, 'list-layout.json'),
      JSON.stringify({ version: 1, layout: { width: 320, hidden: false, collapsedFolders: ['/work/a'] } }),
    )
    expect(new ListLayoutStore(dir, vi.fn()).get()).toEqual({
      ...DEFAULT_LIST_LAYOUT,
      width: 320,
      collapsedFolders: ['/work/a'],
    })
  })

  it('drops hidden ids no longer in the list, and keeps that across restarts', () => {
    const dir = tempDir()
    const store = new ListLayoutStore(dir, vi.fn())
    store.update({ hiddenEntries: ['s1', 'removed', 'c1'], hiddenFolders: ['/work/gone'] })
    const changed = vi.fn()
    store.on('changed', changed)
    store.dropUnknownHiddenEntries(new Set(['s1', 'c1', 'other']))
    // Told to the renderer, so it does not save the forgotten ids again with its next change.
    expect(changed).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ hiddenEntries: ['s1', 'c1'] }))
    store.dropUnknownHiddenEntries(new Set(['s1', 'c1']))
    expect(changed).toHaveBeenCalledTimes(1)
    const reloaded = new ListLayoutStore(dir, vi.fn()).get()
    expect(reloaded.hiddenEntries).toEqual(['s1', 'c1'])
    // A hidden folder stays hidden while it has nothing in it, so new conversations there stay hidden too.
    expect(reloaded.hiddenFolders).toEqual(['/work/gone'])
  })
})
