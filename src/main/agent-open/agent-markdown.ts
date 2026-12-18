import path from 'node:path'
import type { AgentRequest } from '../../shared/agent-requests'
import { isMarkdownPath, NOT_MARKDOWN_MESSAGE } from '../../shared/markdown'
import { isReachableFor } from '../../shared/remote-paths'
import type { AgentOpenChoice } from '../../shared/settings'
import type { SeshManager } from '../seshes/sesh-manager'
import { HELD_TEXT } from './agent-pages'
import type { AgentRequests } from './agent-requests'
import type { OpenAnswer } from './protocol'

export interface AgentMarkdownOptions {
  choice(): AgentOpenChoice
  seshes: Pick<SeshManager, 'openMarkdown' | 'findMarkdown' | 'showTab' | 'isOpen' | 'folderOf'>
  isFile(filePath: string): Promise<boolean>
  /** Opens a file in the program the system uses for it, outside sesh. */
  openOutside(filePath: string): Promise<void>
  /** Where files wait for the user with Ask first. */
  requests: Pick<AgentRequests, 'add'>
  /** Whether Do not disturb is on for a sesh, so its files open in the background. */
  doNotDisturb?(seshId: string): boolean
  /** A file opened in the background, or is held for the user's yes, during Do not disturb. */
  noted?(seshId: string, kind: 'opened' | 'held', filePath: string): void
}

/** Markdown files the agent and tools in a sesh ask to open, handled as the user's setting says. */
export class AgentMarkdown {
  constructor(private readonly options: AgentMarkdownOptions) {}

  /** Opens, asks about or hands on a Markdown file for a sesh, and says what came of it. */
  async handle(seshId: string, target: string): Promise<OpenAnswer> {
    if (!path.isAbsolute(target)) return { outcome: 'problem', message: `${target} is not a full path.` }
    const filePath = path.resolve(target)
    if (!isMarkdownPath(filePath)) return { outcome: 'problem', message: NOT_MARKDOWN_MESSAGE }
    // Checked before the file is looked at: reaching another computer signs in to it with the user's credentials.
    if (!isReachableFor(filePath, this.options.seshes.folderOf(seshId) ?? '')) {
      return {
        outcome: 'problem',
        message:
          `${filePath} is on another computer or a device. sesh opens only files on this computer, ` +
          "or on the network share this sesh's folder is on.",
      }
    }
    if (!(await this.options.isFile(filePath))) return { outcome: 'problem', message: `${filePath} was not found.` }
    const choice = this.options.choice()
    const quiet = this.options.doNotDisturb?.(seshId) ?? false
    const { seshes } = this.options
    // Outside sesh a file opens in front, so during Do not disturb it waits for the user instead.
    if (quiet && (choice === 'never' || !seshes.isOpen(seshId))) {
      const added = this.options.requests.add(seshId, 'markdown', filePath, { outside: true })
      if (added) this.options.noted?.(seshId, 'held', filePath)
      return { outcome: 'asked', message: `${HELD_TEXT}: ${filePath} opens when the user says yes in this sesh.` }
    }
    if (choice === 'never') {
      await this.options.openOutside(filePath)
      return {
        outcome: 'opened-outside',
        message: `Opened ${filePath} with the program for Markdown files, outside sesh, as the user's settings say.`,
      }
    }
    if (!seshes.isOpen(seshId)) return { outcome: 'not-open', message: 'This sesh is no longer open in sesh.' }
    const open = seshes.findMarkdown(seshId, filePath)
    if (open) {
      if (quiet) return { outcome: 'already-open', message: `${filePath} is already open in this sesh.` }
      seshes.showTab(open.id)
      return { outcome: 'already-open', message: `${filePath} is already open in this sesh. sesh shows its tab.` }
    }
    if (choice === 'ask') {
      const added = this.options.requests.add(seshId, 'markdown', filePath)
      if (quiet && added) this.options.noted?.(seshId, 'held', filePath)
      return {
        outcome: 'asked',
        message: `sesh asked the user whether to open ${filePath}. It opens in this sesh if they agree.`,
      }
    }
    seshes.openMarkdown(seshId, filePath, { show: !quiet })
    if (quiet) this.options.noted?.(seshId, 'opened', filePath)
    return {
      outcome: 'opened',
      message: quiet
        ? `Opened ${filePath} as a Markdown tab of this sesh, in the background: the user has Do not disturb on, so the tab is not shown yet. It updates by itself when the file changes.`
        : `Opened ${filePath} as a Markdown tab of this sesh. It updates by itself when the file changes.`,
    }
  }

  /** The user agreed to a file: it opens as a tab of its sesh, or outside when held so. Resolves to why not, or undefined. */
  async accept({ seshId, target, outside }: AgentRequest): Promise<string | undefined> {
    if (outside) {
      await this.options.openOutside(target)
      return undefined
    }
    if (!this.options.seshes.isOpen(seshId)) return 'The sesh is no longer open.'
    this.options.seshes.openMarkdown(seshId, target)
    return undefined
  }
}
