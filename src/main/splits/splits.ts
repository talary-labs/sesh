import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import {
  joinSplit,
  maximisedFollows,
  withMaximised,
  leaveSplit,
  parseSplit,
  splitOf,
  swapPanes,
  withLayout,
  withShares,
  withoutClosed,
  type JoinPlace,
  type Split,
  type SplitLayout,
} from '../../shared/splits'

/** A split as kept for the next start. Its id is kept too, so what is saved by split id still finds it. */
export type SavedSplit = Split

/** The splits of open seshes. Emits 'changed' with all of them whenever one changes. */
export class Splits extends EventEmitter<{ changed: [splits: Split[]] }> {
  private splits: Split[] = []

  constructor(private readonly newId: () => string = randomUUID) {
    super()
  }

  list(): Split[] {
    return this.splits
  }

  /** Returns `'full'` when the target's split has no room; nothing changes then. */
  join(seshId: string, targetSeshId: string, place: JoinPlace): 'joined' | 'full' {
    const joined = joinSplit(this.splits, seshId, targetSeshId, place, this.newId)
    if (joined === 'full') return 'full'
    this.set(joined)
    return 'joined'
  }

  swap(seshId: string, otherSeshId: string): void {
    this.set(swapPanes(this.splits, seshId, otherSeshId))
  }

  /**
   * Takes a sesh out of its split. `beforeLeaving` runs while it is still in it, for what must move away from its
   * pane first. When its pane filled the split, every pane shows again before that, so nothing else is maximised in
   * its place.
   */
  leave(seshId: string, beforeLeaving?: () => void): void {
    if (splitOf(this.splits, seshId)?.maximised === seshId) this.setMaximised(seshId, false)
    beforeLeaving?.()
    this.set(leaveSplit(this.splits, seshId))
  }

  setLayout(splitId: string, layout: SplitLayout): void {
    this.set(withLayout(this.splits, splitId, layout))
  }

  setShares(splitId: string, rowShares: unknown, columnShares: unknown): void {
    this.set(this.splits.map((split) => (split.id === splitId ? withShares(split, rowShares, columnShares) : split)))
  }

  /** One pane fills its split, the others hidden but kept; or, with `on` false, every pane shows again. */
  setMaximised(seshId: string, on: boolean): void {
    this.set(withMaximised(this.splits, seshId, on))
  }

  /** A sesh was shown: when its split is maximised, it is the pane that fills it now. */
  shown(seshId: string): void {
    this.set(maximisedFollows(this.splits, seshId))
  }

  /** Follows the open seshes: a closed sesh leaves its split. */
  update(openIds: ReadonlySet<string>): void {
    this.set(withoutClosed(this.splits, openIds))
  }

  snapshot(): SavedSplit[] {
    return this.splits
  }

  /** Takes back saved splits, keeping only open seshes that are in no split yet. */
  restore(saved: readonly unknown[], openIds: ReadonlySet<string>): void {
    const taken = new Set(this.splits.flatMap((split) => split.seshIds))
    const ids = new Set(this.splits.map((split) => split.id))
    const restored: Split[] = []
    for (const value of saved) {
      const split = parseSplit(value, this.newId())
      if (split && ids.has(split.id)) split.id = this.newId()
      if (split) ids.add(split.id)
      if (!split || split.seshIds.some((seshId) => taken.has(seshId))) continue
      const [kept] = withoutClosed([split], openIds)
      if (!kept) continue
      for (const seshId of kept.seshIds) taken.add(seshId)
      restored.push(kept)
    }
    this.set([...this.splits, ...restored])
  }

  private set(splits: Split[]): void {
    if (JSON.stringify(splits) === JSON.stringify(this.splits)) return
    this.splits = splits
    this.emit('changed', splits)
  }
}
