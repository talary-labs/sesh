import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { statSync } from 'node:fs'
import type { SeshNotification } from '../../shared/notifications'
import type { AgentActivity, Sesh } from '../../shared/sesh'
import type { NewNotification } from '../notifications/notification-history'
import { activityAfter, attentionKind, helperQuestionReturn } from '../seshes/agent-activity'
import { stillInBackground } from '../seshes/background-work'
import { ConversationWatcher } from '../seshes/conversation-events'
import type { Attention } from '../seshes/sesh-manager'
import type { HostSesh, SeshActivity, SeshesFrame } from './protocol'

export interface HostSeshesOptions {
  /** A sesh needs the user while no app is connected. */
  notify: (seshId: string, attention: Attention) => void
  /** Where a sesh's events file ends now, for a sesh the app gave no offset for; 0 when it cannot be read. */
  endOf?: (file: string) => number
}

/**
 * The open seshes as the app last described them, and what their agents do. While an app is connected its word is
 * the truth; while none is, the host follows each sesh's events from where the app left off and asks to notify.
 * Emits 'changed' when anything the tray shows changes.
 */
export class HostSeshes extends EventEmitter<{ changed: [] }> {
  private frame?: SeshesFrame
  private readonly activities = new Map<string, SeshActivity>()
  /** What a sesh goes back to once a helper's question is answered, while it shows that question. */
  private readonly afterHelperQuestion = new Map<string, SeshActivity>()
  private readonly watchers = new Map<string, ConversationWatcher>()
  private appConnected = false

  constructor(private readonly options: HostSeshesOptions) {
    super()
  }

  /** What the app sent last, if it sent anything. */
  get state(): SeshesFrame | undefined {
    return this.frame
  }

  /** The open seshes, with what their agents do now. */
  list(): HostSesh[] {
    return (this.frame?.seshes ?? []).map((sesh) => ({ ...sesh, activity: this.activities.get(sesh.id) ?? 'idle' }))
  }

  get(seshId: string): HostSesh | undefined {
    return this.list().find(({ id }) => id === seshId)
  }

  /** The app described its seshes again. */
  update(frame: SeshesFrame): void {
    this.frame = frame
    this.activities.clear()
    for (const { id, activity } of frame.seshes) this.activities.set(id, activity)
    this.emit('changed')
  }

  /** An app connected: it follows the seshes itself from now on. */
  appArrived(): void {
    this.appConnected = true
    this.stop()
  }

  /** The last app went away: the host follows the seshes until one comes back. */
  appLeft(): void {
    this.appConnected = false
    for (const sesh of this.frame?.seshes ?? []) this.follow(sesh)
  }

  /** A sesh stopped running in the host: it is no longer followed, shows idle and waits for nothing. */
  stopped(seshId: string): void {
    this.watchers.get(seshId)?.stop()
    this.watchers.delete(seshId)
    if (this.frame?.seshes.some((sesh) => sesh.id === seshId && sesh.waitUntil !== undefined)) {
      this.frame = {
        ...this.frame,
        seshes: this.frame.seshes.map((sesh) => (sesh.id === seshId ? withoutWaitUntil(sesh) : sesh)),
      }
      this.emit('changed')
    }
    if (this.activities.get(seshId) === 'idle') return
    this.activities.set(seshId, 'idle')
    this.emit('changed')
  }

  /** Stops following every sesh. */
  stop(): void {
    for (const watcher of this.watchers.values()) watcher.stop()
    this.watchers.clear()
  }

  private follow(sesh: HostSesh): void {
    if (this.appConnected || this.watchers.has(sesh.id)) return
    const endOf = this.options.endOf ?? fileEnd
    const watcher = new ConversationWatcher({
      eventsFile: sesh.eventsFile,
      conversationId: sesh.conversationId,
      // Where the app's reading stopped, so nothing written while it was closing is missed.
      startOffset: sesh.eventsOffset ?? endOf(sesh.eventsFile),
    })
    watcher.on('event', (event) => {
      const shown = this.activities.get(sesh.id) ?? 'idle'
      const before = asAgentActivity(shown)
      const back = this.afterHelperQuestion.get(sesh.id)
      // No one looks at a sesh while sesh is closed.
      const after = activityAfter(before, event, false, back === undefined ? undefined : asAgentActivity(back))
      const kind = attentionKind(before, after, event)
      const inBackground = stillInBackground(shown === 'background' || back === 'background', event)
      const next = after === 'idle' && inBackground ? 'background' : after
      if (next !== shown) {
        const returnTo = helperQuestionReturn(shown, next, event)
        if (returnTo === undefined) this.afterHelperQuestion.delete(sesh.id)
        else this.afterHelperQuestion.set(sesh.id, returnTo)
        this.activities.set(sesh.id, next)
        this.emit('changed')
      }
      if (kind) this.options.notify(sesh.id, { kind, event })
    })
    watcher.on('conversation', (conversationId) => {
      if (!this.frame) return
      this.frame = {
        ...this.frame,
        seshes: this.frame.seshes.map((s) => (s.id === sesh.id ? { ...s, conversationId } : s)),
      }
    })
    this.watchers.set(sesh.id, watcher)
    watcher.start()
  }
}

function withoutWaitUntil(sesh: HostSesh): HostSesh {
  const { waitUntil: _waitUntil, ...rest } = sesh
  return rest
}

/** A sesh as the notifier needs it, from what the app said of it. */
export function seshFor(sesh: HostSesh): Sesh {
  return {
    id: sesh.id,
    folder: sesh.folder,
    ...(sesh.title ? { title: sesh.title } : {}),
    conversationId: sesh.conversationId,
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
    open: true,
    ...(sesh.colour !== undefined ? { colour: sesh.colour } : {}),
    muted: sesh.muted,
  }
}

/** Notifications the host gave while no app was connected, kept for the app to take into its history. */
export class MissedNotifications {
  private entries: SeshNotification[] = []

  add(notification: NewNotification): SeshNotification {
    const added: SeshNotification = { ...notification, id: randomUUID(), read: false, done: false }
    this.entries.push(added)
    return added
  }

  markRead(id: string): void {
    this.entries = this.entries.map((entry) => (entry.id === id ? { ...entry, read: true } : entry))
  }

  /** Every notification kept, oldest first, after which none are kept. */
  take(): SeshNotification[] {
    return this.entries.splice(0)
  }
}

/** Background work only shows while the agent is free, so for what follows it counts as free. */
function asAgentActivity(activity: SeshActivity): AgentActivity {
  return activity === 'background' ? 'idle' : activity
}

function fileEnd(file: string): number {
  try {
    return statSync(file).size
  } catch {
    return 0
  }
}
