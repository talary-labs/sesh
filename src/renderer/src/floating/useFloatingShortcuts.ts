import { useEffect } from 'react'
import { dock, zoom } from '../actions'
import { shortcutFor, type ShortcutAction } from '../shortcuts'

/** The shortcuts a floating window handles. Every other key goes to the terminal. */
const FLOATING_SHORTCUTS: Partial<Record<ShortcutAction, (tabId: string) => void>> = {
  'float-sesh': dock,
  'zoom-in': () => zoom(1),
  'zoom-out': () => zoom(-1),
  'zoom-reset': () => zoom(0),
}

/** Docking and zoom shortcuts in a floating window, handled before the terminal sees the key. */
export function useFloatingShortcuts(tabId: string): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const action = shortcutFor(event)
      const run = action && FLOATING_SHORTCUTS[action]
      if (!run) return
      event.preventDefault()
      event.stopPropagation()
      run(tabId)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [tabId])
}
