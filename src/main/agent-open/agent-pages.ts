import type { AgentRequest } from '../../shared/agent-requests'
import { BROWSERS, browserByName, type BrowserId } from '../../shared/browsers'
import type { AgentOpenChoice } from '../../shared/settings'
import { notWebAddressMessage, webAddress } from '../../shared/web-address'
import type { WebWindows } from '../web/web-windows'
import type { AgentRequests } from './agent-requests'
import type { OpenAnswer } from './protocol'

export interface AgentPagesOptions {
  choice(): AgentOpenChoice
  web: Pick<WebWindows, 'open' | 'showOpen' | 'installedBrowsers' | 'canOpenInBackground'>
  /** Opens an address in the browser the normal way, outside sesh. */
  openOutside(address: string): Promise<void>
  /** Where pages wait for the user with Ask first. */
  requests: Pick<AgentRequests, 'add'>
  /** A page was shown, in the sesh or outside it, that no bookmark opened. */
  shown?(seshId: string, address: string): void
  /** Whether Do not disturb is on for a sesh, so its pages open in the background. */
  doNotDisturb?(seshId: string): boolean
  /** A page opened in the background, or is held for the user's yes, during Do not disturb. */
  noted?(seshId: string, kind: 'opened' | 'held', address: string): void
  /** The time in milliseconds; the system clock when left out. */
  now?(): number
}

/** Why a page or file waits for the user during Do not disturb, for the agent. */
export const HELD_TEXT = 'The user has Do not disturb on and it cannot open in the background, so sesh holds it'

/** A link the user clicked and the same page asked for by a tool within this time are one open, not two. */
const SAME_OPEN_MS = 2000

/** Pages the agent and tools in a sesh ask to open, handled as the user's setting says. */
export class AgentPages {
  /** When the user last clicked each link, by sesh and address. */
  private readonly clicked = new Map<string, number>()

  constructor(private readonly options: AgentPagesOptions) {}

  /**
   * Opens a link the user clicked in one of a sesh's terminals, as the setting says but with no question: the click is
   * the user's yes.
   */
  async openClicked(seshId: string, target: string): Promise<void> {
    const address = webAddress(target)
    if (!address) return
    const now = this.now()
    for (const [key, at] of this.clicked) if (now - at >= SAME_OPEN_MS) this.clicked.delete(key)
    const key = clickKey(seshId, address)
    this.clicked.set(key, now)
    try {
      const inSesh = this.options.choice() !== 'never'
      if (!inSesh || !this.options.web.showOpen(seshId, address)) {
        const opened = inSesh && (await this.options.web.open(seshId, address)).outcome === 'opened'
        if (!opened) await this.options.openOutside(address)
      }
    } catch (error) {
      this.clicked.delete(key)
      throw error
    }
    // A slow browser start must not use up the time in which the agent's copy counts as this click.
    this.clicked.set(key, this.now())
    this.options.shown?.(seshId, address)
  }

  /**
   * Opens, asks about or hands on a page for a sesh, and says what came of it. `browserName` is the browser the agent
   * named, used when it is installed; `label` names the page in the request and the answer, such as a bookmark.
   */
  async handle(
    seshId: string,
    target: string,
    options: { browserName?: string; label?: string } = {},
  ): Promise<OpenAnswer> {
    const { browserName, label } = options
    const address = webAddress(target)
    if (!address) return { outcome: 'problem', message: notWebAddressMessage(target) }
    const named = label ? `${label} (${address})` : address
    if (this.justClicked(seshId, address)) {
      return { outcome: 'already-open', message: `The user opened ${named} from the terminal.` }
    }
    const choice = this.options.choice()
    const quiet = this.options.doNotDisturb?.(seshId) ?? false
    const hold = (browser?: BrowserId): OpenAnswer => {
      const added = this.options.requests.add(seshId, 'page', address, {
        ...(browser ? { browser } : {}),
        ...(label ? { label } : {}),
        ...(choice === 'never' ? { outside: true } : {}),
      })
      if (added) this.options.noted?.(seshId, 'held', address)
      return { outcome: 'asked', message: `${HELD_TEXT}: ${named} opens when the user says yes in this sesh.` }
    }
    if (choice === 'never') {
      if (quiet) return hold()
      await this.options.openOutside(address)
      if (!label) this.options.shown?.(seshId, address)
      const unused = browserName === undefined ? '' : ' The browser you named was not used.'
      return {
        outcome: 'opened-outside',
        message: `Opened ${named} in the browser, outside sesh, as the user's settings say.${unused}`,
      }
    }
    const { browser, note } = resolveNamed(browserName, this.options.web.installedBrowsers())
    if (this.options.web.showOpen(seshId, address, browser, { raise: !quiet })) {
      if (!label) this.options.shown?.(seshId, address)
      return { outcome: 'already-open', message: `${named} is already open${inBrowser(browser)} in this sesh.` }
    }
    if (quiet && choice !== 'ask' && !this.options.web.canOpenInBackground(browser)) return hold(browser)
    if (choice === 'ask') {
      const added = this.options.requests.add(seshId, 'page', address, {
        ...(browser ? { browser } : {}),
        ...(label ? { label } : {}),
      })
      if (quiet && added) this.options.noted?.(seshId, 'held', address)
      return {
        outcome: 'asked',
        message: `sesh asked the user whether to open ${named}${inBrowser(browser)}. It opens in this sesh if they agree.${note}`,
      }
    }
    const result = await this.options.web.open(seshId, address, browser, { background: quiet })
    if (result.outcome === 'problem') return { outcome: 'problem', message: result.problem.message }
    if (!label) this.options.shown?.(seshId, result.window.address)
    if (quiet) this.options.noted?.(seshId, 'opened', result.window.address)
    const where = browserName === undefined ? '' : `${inBrowser(result.window.browser)},`
    const opened = label ? `${label} (${result.window.address})` : result.window.address
    return {
      outcome: 'opened',
      message: quiet
        ? `Opened ${opened}${where} in the background, in a web window of this sesh: the user has Do not disturb on, so it did not come to the front.${note}`
        : `Opened ${opened}${where} in a web window of this sesh.${note}`,
    }
  }

  private justClicked(seshId: string, address: string): boolean {
    const at = this.clicked.get(clickKey(seshId, address))
    return at !== undefined && this.now() - at < SAME_OPEN_MS
  }

  private now(): number {
    return this.options.now?.() ?? Date.now()
  }

  /** The user agreed to a page: it opens in its sesh, or outside when held so. Resolves to why it did not, or undefined. */
  async accept(request: AgentRequest): Promise<string | undefined> {
    if (request.outside) {
      await this.options.openOutside(request.target)
      return undefined
    }
    const result = await this.options.web.open(request.seshId, request.target, request.browser)
    if (result.outcome === 'problem') return result.problem.message
    if (!request.label) this.options.shown?.(request.seshId, result.window.address)
    return undefined
  }
}

function clickKey(seshId: string, address: string): string {
  return `${seshId} ${address}`
}

/**
 * The browser a name the agent gave means, when it is installed, and a note for the agent when the name cannot be used
 * (empty when it can, or when no name was given).
 */
export function resolveNamed(
  browserName: string | undefined,
  installed: readonly BrowserId[],
): { browser?: BrowserId; note: string } {
  if (browserName === undefined) return { note: '' }
  const named = browserByName(browserName)
  if (named && installed.includes(named)) return { browser: named, note: '' }
  const usual = ", so the user's usual browser was used."
  if (named) return { note: ` ${BROWSERS[named].name} is not installed${usual}` }
  return { note: ` "${browserName}" is not a browser sesh can open pages in (it can: ${installed.join(', ')})${usual}` }
}

/** " in Google Chrome" for a browser, or '' for none. */
export function inBrowser(browser?: BrowserId): string {
  return browser ? ` in ${BROWSERS[browser].name}` : ''
}
