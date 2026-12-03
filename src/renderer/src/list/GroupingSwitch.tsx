import { FolderTree } from 'lucide-react'
import { Button } from '../components/Button'
import styles from './ActiveSeshes.module.css'

interface GroupingSwitchProps {
  grouped: boolean
  /** The tooltip while grouping is on, and while it is off. */
  tooltips: { on: string; off: string }
  onToggle: () => void
}

/** A panel's group-by-folder switch: one folder-tree icon that lights up while grouping is on. */
export function GroupingSwitch({ grouped, tooltips, onToggle }: GroupingSwitchProps) {
  return (
    <Button
      className={styles.listToggle}
      icon={FolderTree}
      aria-pressed={grouped}
      tooltip={grouped ? tooltips.on : tooltips.off}
      onClick={onToggle}
    />
  )
}
