import type { BrowserId } from './browsers'

/** What the agent or a tool asked for: to open a web page or a Markdown file, or to be told the page in view. */
export type AgentRequestKind = 'page' | 'markdown' | 'this-page'

/** Something the agent or a tool in a sesh asked to open, waiting for the user to say yes. */
export interface AgentRequest {
  id: string
  seshId: string
  kind: AgentRequestKind
  /** A web address for a page or the page in view, a full path for a Markdown file. */
  target: string
  /** What the request is called instead of its target, such as a bookmark with its values. */
  label?: string
  /** For a page, the browser the agent named, when it is installed. */
  browser?: BrowserId
  /** Whether it opens outside sesh once the user says yes, as their settings say. */
  outside?: boolean
}
