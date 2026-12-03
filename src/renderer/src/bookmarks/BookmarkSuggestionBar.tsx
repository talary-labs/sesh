import { BellOff, BookmarkPlus, Clock, Lightbulb, X } from 'lucide-react'
import { PAGES_FOR_OFFER, type BookmarkSuggestion, type SuggestionAnswer } from '../../../shared/bookmarks/suggestions'
import { useAppStore } from '../store'
import { focusTab } from '../terminal/focus-registry'
import styles from './BookmarkSuggestionBar.module.css'
import { Button } from '../components/Button'

interface BookmarkSuggestionBarProps {
  suggestion: BookmarkSuggestion
  /** The sesh's folder, offered as a folder for the bookmark. */
  seshFolder: string
  /** The tab that gets the keyboard back once the offer is answered without saving. */
  shownTabId: string
}

/** An offer to save a bookmark: pages opened again and again today, or one the agent suggests. Only the owner answers it. */
export function BookmarkSuggestionBar({ suggestion, seshFolder, shownTabId }: BookmarkSuggestionBarProps) {
  const answer = async (choice: SuggestionAnswer): Promise<void> => {
    const draft = await window.sesh.bookmarkSuggestions.answer(suggestion.id, choice)
    if (draft) useAppStore.getState().openDialog({ kind: 'bookmark-form', draft, seshFolder })
    else focusTab(shownTabId)
  }
  const what = suggestion.plain ? 'bookmark' : 'smart address'
  if (suggestion.from === 'agent') {
    const [address] = suggestion.addresses
    return (
      <div
        className={styles.bar}
        role="region"
        aria-label="Bookmark suggestion"
        data-bookmark-suggestion={suggestion.id}
      >
        <Lightbulb size={16} aria-hidden />
        <span className={styles.text} title={address}>
          {`The agent suggests a ${what}: ${suggestion.label}, ${address}. Save it?`}
        </span>
        <Button
          icon={BookmarkPlus}
          label="Review and save..."
          tooltip="Open the bookmark form with this bookmark filled in. Nothing is saved until you save the form"
          onClick={() => void answer('save')}
        />
        <Button
          icon={X}
          label="No"
          tooltip="Turn this suggestion down; nothing is saved"
          onClick={() => void answer('later')}
        />
      </div>
    )
  }
  return (
    <div className={styles.bar} role="region" aria-label="Bookmark suggestion" data-bookmark-suggestion={suggestion.id}>
      <Lightbulb size={16} aria-hidden />
      <span className={styles.text} title={suggestion.addresses.join('\n')}>
        {suggestion.plain
          ? `You opened ${suggestion.label} ${PAGES_FOR_OFFER} times today. Save it as a bookmark?`
          : `You opened ${PAGES_FOR_OFFER} pages like ${suggestion.label} today. Save as a smart address?`}
      </span>
      <Button
        icon={BookmarkPlus}
        label={`Save as ${what}...`}
        tooltip={
          suggestion.plain
            ? 'Open the bookmark form with this page filled in. Nothing is saved until you save the form'
            : 'Open the bookmark form with a blank where these pages differed. Nothing is saved until you save the form'
        }
        onClick={() => void answer('save')}
      />
      <Button
        icon={Clock}
        label="Not now"
        tooltip="Hide this offer; sesh does not offer it again today"
        onClick={() => void answer('later')}
      />
      <Button
        icon={BellOff}
        label="Don't suggest this again"
        tooltip="Never offer to save pages of this kind. Settings can turn off all offers"
        onClick={() => void answer('never')}
      />
    </div>
  )
}
