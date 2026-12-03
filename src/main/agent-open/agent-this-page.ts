import type { AgentOpenChoice } from '../../shared/settings'
import type { PageInView } from '../web/web-windows'
import type { AgentRequests } from './agent-requests'
import type { OpenAnswer } from './protocol'

/** How long the agent waits for the user to say whether it may be told the page. */
const ASK_TIMEOUT_MS = 120_000

export interface AgentThisPageOptions {
  choice(): AgentOpenChoice
  pageInView(seshId: string): PageInView | undefined
  requests: Pick<AgentRequests, 'ask'>
  askTimeoutMs?: number
}

export const NEVER_MESSAGE =
  "The user's settings do not let sesh tell the agent which page they are looking at. Ask the user for the address."
export const DISMISSED_MESSAGE = 'The user chose not to share the page they are looking at.'
export const UNANSWERED_MESSAGE = 'The user did not answer whether to share the page they are looking at.'
export const NO_PAGES_MESSAGE = 'This sesh has no web pages open.'

/** Tells the agent in a sesh which page the user is looking at there, as the user's setting allows. */
export class AgentThisPage {
  constructor(private readonly options: AgentThisPageOptions) {}

  async handle(seshId: string): Promise<OpenAnswer> {
    const choice = this.options.choice()
    if (choice === 'never') return { outcome: 'problem', message: NEVER_MESSAGE }
    const page = this.options.pageInView(seshId)
    if (!page) return { outcome: 'listed', message: NO_PAGES_MESSAGE }
    if (choice === 'ask') {
      const label = page.title ?? page.address
      const told = await this.options.requests.ask(
        seshId,
        'this-page',
        page.address,
        { label },
        this.options.askTimeoutMs ?? ASK_TIMEOUT_MS,
      )
      if (told === false) return { outcome: 'problem', message: DISMISSED_MESSAGE }
      if (told === undefined) return { outcome: 'problem', message: UNANSWERED_MESSAGE }
    }
    return { outcome: 'listed', message: describePage(page) }
  }
}

/** The page as the agent reads it: its title and address, and whether the address may be out of date. */
export function describePage(page: PageInView): string {
  const lines = [...(page.title ? [`Title: ${page.title}`] : []), `Address: ${page.address}`]
  if (!page.current) {
    lines.push(
      "sesh's browser extension is not connected, so this is the address the window was opened on; the page may " +
        'have moved on since.',
    )
  }
  return lines.join('\n')
}
