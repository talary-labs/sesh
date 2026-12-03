import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { folderKey } from '../../shared/folders'
import { normalisePanels, clonePanels } from '../../shared/list-panels'
import {
  DEFAULT_LIST_LAYOUT,
  clampHiddenSize,
  clampListWidth,
  type ListLayout,
  type ListLayoutPatch,
} from '../../shared/sesh-list'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'
import { listLayoutPatch } from '../ipc/validate'

/**
 * How the session list is laid out (width, hidden, collapsed groups, hidden folders and entries, panels, the Hidden section), persisted as JSON in
 * the app's user data folder. Kept apart from the settings, so the settings dialog never overwrites a group collapsed
 * while it was open. Emits 'changed' when it changes the layout itself; the renderer's own updates are not echoed.
 */
export class ListLayoutStore extends EventEmitter<{ changed: [ListLayout] }> {
  private readonly store: VersionedStore<ListLayout>

  constructor(userDataDir: string, report: ReportProblem) {
    super()
    this.store = new VersionedStore(
      {
        path: join(userDataDir, 'list-layout.json'),
        what: 'The layout of your session list',
        version: 1,
        field: 'layout',
        parse: (saved) =>
          isRecord(saved) ? normalise({ ...DEFAULT_LIST_LAYOUT, ...listLayoutPatch(saved, false) }) : undefined,
        initial: () => ({ ...DEFAULT_LIST_LAYOUT }),
      },
      report,
    )
  }

  get(): ListLayout {
    const layout = this.store.value
    return {
      ...layout,
      collapsedFolders: [...layout.collapsedFolders],
      hiddenFolders: [...layout.hiddenFolders],
      hiddenEntries: [...layout.hiddenEntries],
      panels: clonePanels(layout.panels),
    }
  }

  /** Applies and saves a change. A width out of range is brought into range, and the panels made whole. */
  update(patch: ListLayoutPatch): ListLayout {
    this.store.set(normalise({ ...this.store.value, ...patch }))
    return this.get()
  }

  /** Forgets hidden ids that `known` no longer has, such as conversations the agent has since removed. */
  dropUnknownHiddenEntries(known: ReadonlySet<string>): void {
    const { hiddenEntries } = this.store.value
    const kept = hiddenEntries.filter((id) => known.has(id))
    if (kept.length === hiddenEntries.length) return
    this.store.set({ ...this.store.value, hiddenEntries: kept })
    this.emit('changed', this.get())
  }
}

function normalise(layout: ListLayout): ListLayout {
  return {
    width: clampListWidth(layout.width),
    hidden: layout.hidden,
    collapsed: layout.collapsed,
    collapsedFolders: [...new Set(layout.collapsedFolders)],
    hiddenFolders: [...new Set(layout.hiddenFolders.map(folderKey))],
    hiddenEntries: [...new Set(layout.hiddenEntries)],
    panels: normalisePanels(layout.panels),
    hiddenExpanded: layout.hiddenExpanded,
    hiddenSize: clampHiddenSize(layout.hiddenSize),
  }
}
