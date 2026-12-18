import { Columns2, SquareArrowDownLeft } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { seshNames } from '../../../shared/sesh-names'
import { Button } from '../components/Button'
import { Dialogs } from '../components/Dialogs'
import { useAppShortcuts } from '../hooks/useAppShortcuts'
import { useMainProcessSync } from '../hooks/useMainProcessSync'
import { shortcutKey } from '../shortcuts'
import { SeshPanes } from '../split/SeshPanes'
import { SplitLayoutSwitch } from '../split/SplitLayoutSwitch'
import { dockSplit } from '../split/split-actions'
import { useAppStore } from '../store'
import styles from './FloatingApp.module.css'

/**
 * The floating window of a whole split: its panes as in the main window, with the split's layout button and a way
 * back. It has no session list and none of the main window's own buttons.
 */
export function FloatingSplitApp({ splitId }: { splitId: string }) {
  useMainProcessSync()
  useAppShortcuts()
  const { names, ready } = useAppStore(
    useShallow((state) => {
      const split = state.splits.find(({ id }) => id === splitId)
      const named = (seshId: string): string[] => {
        const open = state.seshes.find(({ sesh }) => sesh.id === seshId)
        return open ? [seshNames(open.sesh).name] : []
      }
      return { names: split?.seshIds.flatMap(named).join(', ') ?? '', ready: state.settings !== null }
    }),
  )
  if (!ready) return null
  return (
    <div className={styles.window} data-floating-split={splitId}>
      <header className={styles.bar} aria-label="Floating split">
        <Columns2 size={14} aria-hidden />
        <span className={styles.splitNames} title={`This split floats in its own window: ${names}`}>
          {names}
        </span>
        <SplitLayoutSwitch />
        <Button
          icon={SquareArrowDownLeft}
          label="Dock back"
          data-dock-split={splitId}
          tooltip={`Put this split back into sesh's main window (${shortcutKey('float-split')}, or close this window). Its seshes keep running`}
          onClick={() => dockSplit(splitId)}
        />
      </header>
      <main className={styles.splitMain}>
        <SeshPanes />
      </main>
      <Dialogs />
    </div>
  )
}
