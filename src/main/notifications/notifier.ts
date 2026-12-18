import { stat } from 'node:fs/promises'
import path from 'node:path'
import { notificationKindText, type NotificationKind } from '../../shared/notifications'
import type { Sesh } from '../../shared/sesh'
import { searchTranscript } from '../conversations/transcript'
import { readTailLines } from '../conversations/transcript-tail'
import type { Attention } from '../seshes/sesh-manager'
import type { NewNotification, NotificationHistory } from './notification-history'
import { errorOf, lastMessageOf, notificationMessageOf, previewText, toolNameOf, transcriptPreview } from './preview'

/** What a desktop notification shows. Plain text only. */
export interface Toast {
  seshId: string
  title: string
  body: string
}

/** Shows desktop notifications. */
export interface Toaster {
  /** Shows `toast`; `onClick` runs when the user clicks it. */
  show(toast: Toast, onClick: () => void): void
}

export interface NotifierOptions {
  history: Pick<NotificationHistory, 'add' | 'markRead'>
  toaster: Toaster
  seshOf: (seshId: string) => Sesh | undefined
  isLookingAt: (seshId: string) => boolean
  /** Whether Do not disturb is on for a sesh now. */
  doNotDisturb: (seshId: string) => boolean
  /** The last lines of a conversation's transcript; none when it cannot be found. */
  transcriptTail: (conversationId: string) => Promise<string[]>
  /** Switches to a sesh and brings its windows forward, opening it again when it has closed. */
  goTo: (seshId: string) => void | Promise<void>
  /** How long to wait before reading the transcript, so it holds the agent's last message. */
  previewDelayMs?: number
}

const PREVIEW_DELAY_MS = 300

/** The longest sesh title or folder a notification shows. */
const NAME_LENGTH = 100

/** Tells the user when a sesh needs them: an entry in the history, and a desktop notification unless silenced. */
export class Notifier {
  private stopped = false

  constructor(private readonly options: NotifierOptions) {}

  async notify(seshId: string, attention: Attention): Promise<void> {
    const { history, toaster, isLookingAt, doNotDisturb } = this.options
    if (!this.needsTelling(seshId)) return
    const preview = await this.preview(seshId, attention)
    // The user may have switched to the sesh or closed it while the preview was read, or sesh may be quitting.
    const sesh = this.options.seshOf(seshId)
    if (!sesh || this.stopped || !this.needsTelling(seshId)) return
    const entry = entryFor(sesh, attention.kind, preview)
    const { title, folder } = entry
    const added = history.add(entry)
    if (doNotDisturb(seshId) || isLookingAt(seshId)) return
    const body = `${notificationKindText(attention.kind)} in ${folder}${
      preview
        ? `
${preview}`
        : ''
    }`
    toaster.show({ seshId, title, body }, () => {
      history.markRead(added.id)
      Promise.resolve(this.options.goTo(seshId)).catch((error: unknown) =>
        console.warn(`Could not go to sesh ${seshId} from its notification:`, error),
      )
    })
  }

  /** Adds a page or file that opened in the background, or is held, to the history, with no desktop notification. */
  note(seshId: string, kind: 'opened' | 'held', target: string): void {
    const sesh = this.options.seshOf(seshId)
    if (sesh && !this.stopped) this.options.history.add(entryFor(sesh, kind, previewText(target)))
  }

  /** sesh is quitting: notifications still on their way are dropped. */
  stop(): void {
    this.stopped = true
  }

  private needsTelling(seshId: string): boolean {
    return !this.stopped && this.options.seshOf(seshId)?.open === true && !this.options.isLookingAt(seshId)
  }

  /** What the agent said or asks, as plain text; empty when nothing can be read. */
  private async preview(seshId: string, { kind, event, exitCode }: Attention): Promise<string> {
    const record = event?.record
    const fromTranscript = async (toolName?: string): Promise<string | undefined> => {
      const sesh = this.options.seshOf(seshId)
      if (!sesh) return undefined
      await delay(this.options.previewDelayMs ?? PREVIEW_DELAY_MS)
      const lines = await this.options.transcriptTail(sesh.conversationId).catch(() => [])
      return transcriptPreview(lines, kind, toolName)
    }
    let text: string | undefined
    switch (kind) {
      case 'done':
        text = lastMessageOf(record) ?? (await fromTranscript()) ?? notificationMessageOf(record)
        break
      case 'failed':
        // Claude Code puts the error's text in a failed turn's last message.
        text = lastMessageOf(record) ?? errorOf(record)
        break
      case 'question':
        text = lastMessageOf(record) ?? (await fromTranscript()) ?? notificationMessageOf(record)
        break
      case 'permission': {
        const toolName = toolNameOf(record)
        text = (await fromTranscript(toolName)) ?? notificationMessageOf(record) ?? toolName
        break
      }
      case 'ended':
        text = exitCode === undefined ? undefined : `Claude Code stopped with exit code ${exitCode}.`
        break
    }
    return text ? previewText(text) : ''
  }
}

/** A history entry for a sesh as it is named now. */
function entryFor(sesh: Sesh, kind: NotificationKind, preview: string): NewNotification {
  return {
    seshId: sesh.id,
    title: previewText(sesh.title ?? (path.basename(sesh.folder) || sesh.folder), NAME_LENGTH),
    folder: previewText(sesh.folder, NAME_LENGTH),
    ...(sesh.colour === undefined ? {} : { colour: sesh.colour }),
    kind,
    preview,
    at: new Date().toISOString(),
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** The last lines of a conversation's transcript, enough to hold its last assistant message. */
export async function transcriptTail(claudeHome: string, conversationId: string): Promise<string[]> {
  // The id names a file, so one that could leave the projects folder is not looked for.
  if (!/^[\w-]+$/.test(conversationId)) return []
  const file = await searchTranscript(claudeHome, conversationId)
  if (!file) return []
  const { size } = await stat(file)
  return readTailLines(file, size, (line) => line.includes('"assistant"'))
}
