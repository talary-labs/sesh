/**
 * An offer to save a bookmark, shown in one sesh: pages opened again and again there, or a bookmark its agent
 * suggested.
 */
export interface BookmarkSuggestion {
  id: string
  seshId: string
  /** Who made the offer: sesh, from pages opened again and again, or the sesh's agent. */
  from: 'pages' | 'agent'
  /** The kind of page, such as "example.deskly.com/a/tickets/..."; for the agent's offer, the bookmark's name. */
  label: string
  /** True when the pages were the same page, so the offer is a plain bookmark rather than a smart address. */
  plain: boolean
  /** The pages that led to the offer; for the agent's offer, the bookmark's address. */
  addresses: string[]
}

/** How the owner answered an offer: save it (the form opens), not now (for today), or never for this kind of page. */
export type SuggestionAnswer = 'save' | 'later' | 'never'

export const SUGGESTION_ANSWERS: readonly SuggestionAnswer[] = ['save', 'later', 'never']

/** How many pages of the same kind in a day lead to an offer. */
export const PAGES_FOR_OFFER = 3
