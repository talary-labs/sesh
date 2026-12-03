import { FolderPlus } from 'lucide-react'
import { shortcutKey } from '../shortcuts'
import { Button } from './Button'
import styles from './EmptyState.module.css'

/** Shown when no sesh is open: what a sesh is and how to start one. */
export function EmptyState({ onNewSesh }: { onNewSesh: () => void }) {
  return (
    <div className={styles.empty}>
      <h1 className={styles.title}>Start a sesh</h1>
      <p className={styles.text}>
        A sesh is one task with its own Claude Code conversation. Pick the folder the task belongs in: a repo, a
        subfolder, a notes vault, a support folder or a folder above many repos. Git is not needed.
      </p>
      <Button
        className={styles.start}
        icon={FolderPlus}
        label="Start a sesh in a folder"
        tooltip={`Choose a folder and start a new conversation there (${shortcutKey('new-sesh')})`}
        variant="primary"
        autoFocus
        onClick={onNewSesh}
      />
      <p className={styles.text}>
        Shortcut: <kbd>{shortcutKey('new-sesh')}</kbd>. Press <kbd>{shortcutKey('help')}</kbd> for every shortcut.
      </p>
    </div>
  )
}
