/** An offer to save pages opened again and again as one bookmark, shown in the sesh where the last one opened. */
export interface BookmarkSuggestion {
  id: string
  seshId: string
  /** The kind of page, such as "example.deskly.com/a/tickets/...". */
  label: string
  /** True when the pages were the same page, so the offer is a plain bookmark rather than a smart address. */
  plain: boolean
  /** The pages that led to the offer. */
  addresses: string[]
}

/** How the owner answered an offer: save it (the form opens), not now (for today), or never for this kind of page. */
export type SuggestionAnswer = 'save' | 'later' | 'never'

export const SUGGESTION_ANSWERS: readonly SuggestionAnswer[] = ['save', 'later', 'never']

/** How many pages of the same kind in a day lead to an offer. */
export const PAGES_FOR_OFFER = 3
