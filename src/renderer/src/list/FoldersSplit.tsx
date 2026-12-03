import { ChevronRight, EyeOff } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { SplitBar } from './SplitBar'
import styles from './FoldersSplit.module.css'
import panelStyles from './ListPanels.module.css'

/** Least heights of the folder groups and of the Hidden part (its title and about two rows), in pixels. */
const MINS = [48, 84] as const

interface FoldersSplitProps {
  /** The folder groups, or what they say when they show nothing. */
  folders: ReactNode
  /** The hidden groups, or what the part says when it shows nothing; drawn only while expanded. */
  hidden: ReactNode
  /** How many hidden entries there are, or match the search while one is set. */
  hiddenCount: number
  searching: boolean
  expanded: boolean
  /** The expanded Hidden part's share of the height it shares with the folder groups. */
  size: number
  onToggle: () => void
  /** Called once a new share is settled. */
  onResize: (size: number) => void
}

/**
 * The Conversations panel's body: the folder groups, and the Hidden title always in view at the bottom. Expanded, the hidden
 * groups show below the title and the two parts scroll on their own, with a bar between them to share the height.
 */
export function FoldersSplit(props: FoldersSplitProps) {
  const { folders, hidden, hiddenCount, searching, expanded, size, onToggle, onResize } = props
  const foldersPart = useRef<HTMLDivElement>(null)
  const hiddenPart = useRef<HTMLElement>(null)
  /** The share while the bar is dragged; kept only once the user lets go. */
  const [dragSize, setDragSize] = useState<number | null>(null)
  const shown = dragSize ?? size

  const measure = (): { above: number; pair: number } | null => {
    const above = foldersPart.current?.getBoundingClientRect().height
    const below = hiddenPart.current?.getBoundingClientRect().height
    return above === undefined || below === undefined ? null : { above, pair: above + below }
  }

  const countLabel = searching
    ? `${hiddenCount} hidden ${hiddenCount === 1 ? 'entry matches' : 'entries match'} the search`
    : `${hiddenCount} hidden`
  const tooltip =
    `What you hid from the folder groups. Click to ${expanded ? 'collapse' : 'expand'} it. ` +
    'Right-click an entry or folder and pick Hide to move it here, or Unhide to put it back' +
    (searching ? '. The count is the hidden entries that match the search' : '')

  return (
    <div className={styles.split}>
      <div
        ref={foldersPart}
        className={styles.foldersPart}
        style={{ flex: expanded ? `${1 - shown} 1 0px` : '1 1 0px' }}
        data-part="folders"
      >
        {folders}
      </div>
      {expanded && (
        <SplitBar
          label="Resize Conversations and Hidden"
          tooltip="Drag to share the height between the folder groups and Hidden, or focus it and use the up and down arrow keys"
          part={1 - shown}
          measure={measure}
          mins={MINS}
          onResize={(part, done) => {
            setDragSize(done ? null : 1 - part)
            if (done) onResize(1 - part)
          }}
        />
      )}
      <section
        ref={hiddenPart}
        aria-labelledby="hidden-heading"
        className={styles.hiddenPart}
        style={expanded ? { flex: `${shown} 1 0px` } : undefined}
        data-expanded={expanded}
      >
        <h2 id="hidden-heading" className={styles.hiddenTitle}>
          <button
            type="button"
            className={styles.hiddenToggle}
            aria-expanded={expanded}
            aria-controls={expanded ? 'hidden-groups' : undefined}
            title={tooltip}
            onClick={onToggle}
          >
            <ChevronRight size={12} className={styles.chevron} aria-hidden />
            <EyeOff size={12} aria-hidden />
            Hidden
            <span className={panelStyles.count} aria-label={countLabel}>
              {hiddenCount}
            </span>
          </button>
        </h2>
        {expanded && (
          <div id="hidden-groups" className={styles.hiddenGroups} data-part="hidden">
            {hidden}
          </div>
        )}
      </section>
    </div>
  )
}
