/** The address parameter that makes the renderer a floating window for one tab: `?float=<tabId>`. */
export const FLOAT_QUERY_KEY = 'float'

/** Before a split's id in that parameter, for the floating window of a whole split: `?float=split:<splitId>`. */
export const FLOAT_SPLIT_PREFIX = 'split:'

/** A split that floats in a window of its own. */
export interface FloatingSplit {
  splitId: string
  /** The sesh whose pane has the keyboard in that window. */
  shownSeshId: string
}
