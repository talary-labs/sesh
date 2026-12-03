import { Eye, EyeOff, FolderPlus, SearchX, X } from 'lucide-react'
import type { ListFilter } from './list-view'
import { shortcutKey } from '../shortcuts'
import { Button } from '../components/Button'
import styles from './Sidebar.module.css'

export type EmptyReason = 'nothing-yet' | 'all-hidden' | 'no-match' | 'hidden-match'

interface ListEmptyProps {
  reason: EmptyReason
  filter: ListFilter
  /** Whether the Hidden section already shows its groups, so there is no need to offer to show them. */
  hiddenExpanded: boolean
  onNewSesh: () => void
  onClearSearch: () => void
  /** Expands the Hidden section. */
  onShowHidden: () => void
}

/** What the folder groups say when they have nothing to show, and what to do about it. */
export function ListEmpty({ reason, filter, hiddenExpanded, onNewSesh, onClearSearch, onShowHidden }: ListEmptyProps) {
  const showHidden = (label: string) =>
    !hiddenExpanded && (
      <Button
        icon={Eye}
        label={label}
        tooltip="Expand the Hidden section at the bottom of Conversations"
        onClick={onShowHidden}
      />
    )
  switch (reason) {
    case 'nothing-yet':
      return (
        <div className={styles.empty} role="status">
          <p className={styles.emptyTitle}>No seshes yet</p>
          <p>
            Every sesh you start, and every Claude Code conversation on this computer, shows up here, grouped by folder.
          </p>
          <Button
            icon={FolderPlus}
            label="Start a sesh"
            tooltip={`Choose a folder and start a new conversation there (${shortcutKey('new-sesh')})`}
            variant="primary"
            onClick={onNewSesh}
          />
        </div>
      )
    case 'all-hidden':
      return (
        <div className={styles.empty} role="status">
          <EyeOff size={20} aria-hidden />
          <p className={styles.emptyTitle}>Everything else is hidden</p>
          <p>Hidden entries and folders are under the Hidden title below. Right-click one there to unhide it.</p>
          {showHidden('Show hidden')}
        </div>
      )
    case 'hidden-match':
      return (
        <div className={styles.empty} role="status">
          <EyeOff size={20} aria-hidden />
          <p className={styles.emptyTitle}>Only hidden entries match</p>
          <p>They are under the Hidden title below.</p>
          {showHidden('Show hidden matches')}
          <Button icon={X} label="Clear search" tooltip="Clear the search (Esc)" onClick={onClearSearch} />
        </div>
      )
    case 'no-match':
      return (
        <div className={styles.empty} role="status">
          <SearchX size={20} aria-hidden />
          <p className={styles.emptyTitle}>Nothing matches “{filter.query.trim()}”</p>
          <p>Search looks at the titles, first messages and folder paths of seshes and conversations.</p>
          <Button icon={X} label="Clear search" tooltip="Clear the search (Esc)" onClick={onClearSearch} />
        </div>
      )
  }
}

/** What the expanded Hidden section says when it shows nothing: how to hide, or that nothing hidden matches `query`. */
export function HiddenEmpty({ query }: { query: string | null }) {
  return (
    <p className={styles.hiddenEmpty} role="status">
      {query === null
        ? 'Nothing is hidden. Right-click an entry or a folder and pick Hide to move it here.'
        : `No hidden entries match “${query}”.`}
    </p>
  )
}

/** A search that leaves a panel with nothing to list, and the way back. */
export interface NoMatch {
  query: string
  onClear: () => void
}

/** One line in a panel the search leaves empty: what does not match, and a button to clear the search. */
export function NoMatchLine({ what, noMatch }: { what: string; noMatch: NoMatch }) {
  return (
    <p className={styles.noMatch} role="status">
      <span className={styles.noMatchText}>
        {what} matches “{noMatch.query}”
      </span>
      <Button
        className={styles.noMatchClear}
        icon={X}
        label="Clear"
        tooltip="Clear the search at the top of the list and show everything again (Esc in the search box)"
        onClick={noMatch.onClear}
      />
    </p>
  )
}
