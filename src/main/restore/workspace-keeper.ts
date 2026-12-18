import type { SavedGroup } from '../web/extension/sesh-groups'
import type { SeshToSave } from '../seshes/sesh-manager'
import type { FloatingState } from '../windows/floating-windows'
import type { SavedSplit } from '../splits/splits'
import type { SavedSplitFloat } from '../windows/floating-splits'
import type { SavedWebWindow, Workspace } from './workspace'

/** How long after the last change the workspace is saved. */
export const SAVE_DELAY_MS = 1000

export interface WorkspaceKeeperOptions {
  save(workspace: Workspace): void
  seshes(): SeshToSave[]
  floating(): FloatingState[]
  splits?(): SavedSplit[]
  floatingSplits?(): SavedSplitFloat[]
  web(): SavedWebWindow[]
  /** Which sesh each browser tab group is. */
  groups?(): SavedGroup[]
  /** Whether the agent has saved the conversation. */
  isKept(conversationId: string): boolean
  /** The workspace sesh started from, so what it knew carries on. */
  restoredFrom?: Workspace
  /** How long after the last change the workspace is saved. */
  saveDelayMs?: number
}

/**
 * Keeps the record of what is open in sesh up to date as the user works, so a crash, power cut or a quit that never
 * finishes still finds it. Call `changed()` on any change; the save follows once changes stop for a moment.
 */
export class WorkspaceKeeper {
  private timer?: NodeJS.Timeout
  private stopped = false
  /** While restoring, what is not back yet is kept from the workspace sesh started from, so saving loses none of it. */
  private restoring = false
  private shown?: string
  /** Conversations known to be saved by the agent, which a transcript the index has not caught up with cannot undo. */
  private readonly kept = new Set<string>()

  constructor(private readonly options: WorkspaceKeeperOptions) {
    const from = options.restoredFrom
    this.shown = from?.shownSeshId
    for (const sesh of from?.seshes ?? []) if (sesh.kept) this.kept.add(sesh.conversationId)
  }

  /** The sesh the main window shows, when it is open. */
  shownSeshId(): string | undefined {
    const shown = this.shown
    return shown !== undefined && this.options.seshes().some(({ id }) => id === shown) ? shown : undefined
  }

  setShown(seshId: string): void {
    if (this.shown === seshId) return
    this.shown = seshId
    this.changed()
  }

  /** Until `release()`, what was open is being brought back: what is not back yet is saved as it was. */
  hold(): void {
    this.restoring = true
  }

  release(): void {
    this.restoring = false
    this.changed()
  }

  /** Something that is kept changed: saves shortly, once changes stop. */
  changed(): void {
    if (this.stopped) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.save(), this.options.saveDelayMs ?? SAVE_DELAY_MS)
  }

  /** Saves now and keeps nothing more, as sesh begins to quit and its seshes and windows close. */
  stop(): void {
    if (this.stopped) return
    this.save()
    this.stopped = true
  }

  /** What is open now, as it would be saved. */
  workspace(): Workspace {
    const seshes = this.options.seshes().map(({ kept, ...sesh }) => {
      if (kept || this.options.isKept(sesh.conversationId)) this.kept.add(sesh.conversationId)
      return { ...sesh, kept: this.kept.has(sesh.conversationId) }
    })
    const groups = this.options.groups?.() ?? []
    const splits = this.options.splits?.() ?? []
    const floatingSplits = this.options.floatingSplits?.() ?? []
    const now: Workspace = {
      seshes,
      floating: this.options.floating(),
      web: this.options.web(),
      ...(splits.length > 0 ? { splits } : {}),
      ...(floatingSplits.length > 0 ? { floatingSplits } : {}),
      ...(groups.length > 0 ? { groups } : {}),
    }
    const from = this.options.restoredFrom
    const merged = this.restoring && from ? withRest(now, from) : now
    const shownSeshId = this.restoring ? from?.shownSeshId : this.shownSeshId()
    return { ...(shownSeshId ? { shownSeshId } : {}), ...merged }
  }

  private save(): void {
    clearTimeout(this.timer)
    this.timer = undefined
    this.options.save(this.workspace())
  }
}

/** `now` with what `from` held that is not back yet added after it. */
function withRest(now: Workspace, from: Workspace): Workspace {
  const rest = <T>(current: T[], saved: T[], key: (item: T) => string): T[] => {
    const present = new Set(current.map(key))
    return [...current, ...saved.filter((item) => !present.has(key(item)))]
  }
  const merged: Workspace = {
    seshes: rest(now.seshes, from.seshes, ({ id }) => id),
    floating: rest(now.floating, from.floating, ({ tabId }) => tabId),
    web: rest(now.web, from.web, ({ id }) => id),
  }
  // A saved split waits whole until one of its seshes is in a split again.
  const inSplit = new Set((now.splits ?? []).flatMap(({ seshIds }) => seshIds))
  const splits = [
    ...(now.splits ?? []),
    ...(from.splits ?? []).filter(({ seshIds }) => !seshIds.some((id) => inSplit.has(id))),
  ]
  if (splits.length > 0) merged.splits = splits
  const floatingSplits = rest(now.floatingSplits ?? [], from.floatingSplits ?? [], ({ splitId }) => splitId)
  if (floatingSplits.length > 0) merged.floatingSplits = floatingSplits
  const groups = rest(now.groups ?? [], from.groups ?? [], ({ key }) => key)
  return groups.length > 0 ? { ...merged, groups } : merged
}
