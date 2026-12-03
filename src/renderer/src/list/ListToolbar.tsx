import { Search, X } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { LIST_SEARCH_ID, focusShownSesh } from '../actions'
import type { ListFilter } from './list-view'
import { shortcutKey } from '../shortcuts'
import { Button } from '../components/Button'
import styles from './Sidebar.module.css'

interface ListToolbarProps {
  filter: ListFilter
  onFilterChange: (change: Partial<ListFilter>) => void
}

/** The search at the top of the list, over every panel. */
export function ListToolbar({ filter, onFilterChange }: ListToolbarProps) {
  /** Escape clears the search, then gives the keyboard back to the shown sesh. */
  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    if (filter.query !== '') onFilterChange({ query: '' })
    else focusShownSesh()
  }

  return (
    <div className={styles.toolbar}>
      <div className={styles.searchBox}>
        <Search size={14} className={styles.searchIcon} aria-hidden />
        <input
          id={LIST_SEARCH_ID}
          type="search"
          className={styles.search}
          placeholder="Search the list"
          aria-label="Search the list"
          title={`Narrow Active, Pinned and Conversations to the seshes and conversations whose title, first message or folder contains this text; each panel's title counts its matches (${shortcutKey('search-list')}). Esc clears it.`}
          value={filter.query}
          spellCheck={false}
          onChange={(event) => onFilterChange({ query: event.target.value })}
          onKeyDown={onSearchKey}
        />
        {filter.query !== '' && (
          <Button
            className={styles.clearSearch}
            icon={X}
            tooltip="Clear the search (Esc)"
            onClick={() => onFilterChange({ query: '' })}
          />
        )}
      </div>
    </div>
  )
}
