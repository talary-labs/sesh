import { EventEmitter } from 'node:events'
import type { FloatingSplit } from '../../shared/floating'
import { seshNames } from '../../shared/sesh-names'
import type { Sesh } from '../../shared/sesh'
import type { Split } from '../../shared/splits'
import type { FloatingPlace, FloatingWindow, FloatingWindows } from './floating-windows'

/** A split's floating state, as saved for the next start and given back then. */
export interface SavedSplitFloat extends FloatingPlace {
  splitId: string
  /** Whether the split floats now, or only has a place from an earlier float. */
  floating: boolean
  /** The sesh whose pane had the keyboard in the split's window. */
  shownSeshId?: string
}

export interface FloatingSplitsOptions {
  /** The windows of the floating splits, by split id: a registry of their own, apart from the tabs' windows. */
  windows: FloatingWindows
  splits(): Split[]
  /** An open sesh, for its name in a window's title. */
  sesh(seshId: string): Pick<Sesh, 'title' | 'folder'> | undefined
}

/**
 * The splits that float in a window of their own, and which pane of each has the keyboard. Closing a split's window by
 * any means the user has docks the split. Emits 'changed' whenever a split floats, docks or gets another pane with the
 * keyboard, and 'placed' once a window stops moving.
 */
export class FloatingSplits extends EventEmitter<{
  changed: [floating: FloatingSplit[]]
  placed: []
}> {
  /** The pane with the keyboard of each split that floats or floated, by split id. */
  private readonly shown = new Map<string, string>()
  /** The last list said, so the same one is not said twice. */
  private said = '[]'

  constructor(private readonly options: FloatingSplitsOptions) {
    super()
    options.windows.on('changed', () => this.emitChanged())
    options.windows.on('placed', () => this.emit('placed'))
  }

  list(): FloatingSplit[] {
    return this.options.windows.tabIds().flatMap((splitId) => {
      const shownSeshId = this.shownOf(splitId)
      return shownSeshId === undefined ? [] : [{ splitId, shownSeshId }]
    })
  }

  isFloating(splitId: string): boolean {
    return this.options.windows.isFloating(splitId)
  }

  /** The floating split a sesh is in, with its window, or undefined when its split is docked or it has none. */
  ofSesh(seshId: string): { splitId: string; window: FloatingWindow } | undefined {
    const split = this.options.splits().find(({ seshIds }) => seshIds.includes(seshId))
    const window = split && this.options.windows.windowOf(split.id)
    return split && window ? { splitId: split.id, window } : undefined
  }

  /** Every floating split's window. */
  windows(): { splitId: string; window: FloatingWindow }[] {
    return this.options.windows.tabIds().flatMap((splitId) => {
      const window = this.options.windows.windowOf(splitId)
      return window ? [{ splitId, window }] : []
    })
  }

  /** The sesh whose pane has the keyboard in a split's window: the one set last while it is in the split, else the first. */
  shownOf(splitId: string): string | undefined {
    const split = this.split(splitId)
    const shown = this.shown.get(splitId)
    return split && shown !== undefined && split.seshIds.includes(shown) ? shown : split?.seshIds[0]
  }

  setShown(splitId: string, seshId: string): void {
    if (this.shownOf(splitId) === seshId) return
    this.shown.set(splitId, seshId)
    this.emitChanged()
  }

  /** Floats a split in a window of its own, at its last place, with the keyboard in `shownSeshId`'s pane. */
  float(splitId: string, shownSeshId?: string): void {
    const split = this.split(splitId)
    if (!split || this.isFloating(splitId)) return
    if (shownSeshId !== undefined && split.seshIds.includes(shownSeshId)) this.shown.set(splitId, shownSeshId)
    this.options.windows.open(splitId, this.title(split))
  }

  /** Docks a floating split back into the main window by closing its window. */
  dock(splitId: string): void {
    this.options.windows.dock(splitId)
  }

  /**
   * Follows the splits: titles change with their seshes, and the window of a split that ended closes without docking.
   * Places of ended splits are forgotten.
   */
  update(): void {
    const splits = new Map(this.options.splits().map((split) => [split.id, split]))
    for (const { splitId, window } of this.windows()) {
      const split = splits.get(splitId)
      if (split) window.setTitle(this.title(split))
      else this.options.windows.closeWithoutDocking(splitId)
    }
    for (const splitId of this.options.windows.placedKeys()) {
      if (!splits.has(splitId)) this.options.windows.forget(splitId)
    }
    for (const splitId of this.shown.keys()) if (!splits.has(splitId)) this.shown.delete(splitId)
    this.emitChanged()
  }

  keepOnScreens(): void {
    this.options.windows.keepOnScreens()
  }

  snapshot(): SavedSplitFloat[] {
    return this.options.windows.snapshot().map(({ tabId: splitId, ...place }) => {
      const shownSeshId = this.shownOf(splitId)
      return { splitId, ...place, ...(shownSeshId !== undefined ? { shownSeshId } : {}) }
    })
  }

  /** Takes back the saved places of splits that exist, and floats again those that floated. */
  restore(saved: readonly SavedSplitFloat[]): void {
    for (const { splitId, bounds, maximised, floating, shownSeshId } of saved) {
      if (!this.split(splitId)) continue
      this.options.windows.setPlace(splitId, { bounds, maximised })
      if (floating) this.float(splitId, shownSeshId)
    }
  }

  private split(splitId: string): Split | undefined {
    return this.options.splits().find(({ id }) => id === splitId)
  }

  private title(split: Split): string {
    const names = split.seshIds.flatMap((seshId) => {
      const sesh = this.options.sesh(seshId)
      return sesh ? [seshNames(sesh).name] : []
    })
    return `Split: ${names.join(', ')} · sesh`
  }

  private emitChanged(): void {
    const list = this.list()
    const now = JSON.stringify(list)
    if (now === this.said) return
    this.said = now
    this.emit('changed', list)
  }
}
