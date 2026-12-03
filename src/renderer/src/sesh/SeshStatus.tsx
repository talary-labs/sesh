import { Circle, CircleAlert, CircleStop } from 'lucide-react'
import type { OpenSesh } from '../../../shared/sesh'
import styles from './SeshStatus.module.css'

export const FLOATING_TEXT = 'Floating in its own window'

/** Whether an open sesh's conversation is running, ended, or ended when it should not have. */
export function StatusIcon({ status }: { status: OpenSesh['status'] }) {
  if (status.state === 'running') return <Circle size={10} fill="currentColor" className={styles.running} aria-hidden />
  if (status.unexpected) return <CircleAlert size={14} className={styles.unexpected} aria-hidden />
  return <CircleStop size={14} className={styles.ended} aria-hidden />
}
