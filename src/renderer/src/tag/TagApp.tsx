import { useEffect, useState, type CSSProperties } from 'react'
import { seshColour } from '../../../shared/sesh-colours'
import type { TagState } from '../../../shared/web'
import { syncFromMain } from '../sync-from-main'
import styles from './TagApp.module.css'

/** The tag on a web window: its sesh's name on a pill in its sesh's colour. */
export function TagApp({ windowId }: { windowId: string }) {
  const [state, setState] = useState<TagState | null>(null)

  useEffect(() => {
    if (styles.page) document.documentElement.classList.add(styles.page)
    const { tag } = window.sesh
    return syncFromMain(tag.onChanged, () => tag.state(windowId), setState)
  }, [windowId])

  if (!state) return null
  const colour = seshColour(state.colour)
  return (
    <div className={styles.tag}>
      <span className={styles.pill} style={{ '--sesh-colour': colour.background } as CSSProperties}>
        <span className={styles.dot} />
        <span className={styles.name}>{state.name}</span>
      </span>
    </div>
  )
}
