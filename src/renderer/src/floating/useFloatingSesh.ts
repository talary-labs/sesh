import { useEffect, useState } from 'react'
import type { OpenSesh } from '../../../shared/sesh'
import type { Settings } from '../../../shared/settings'
import { syncFromMain } from '../sync-from-main'
import { focusTab } from '../terminal/focus-registry'

/**
 * Keeps a floating window in step with the main process: its sesh (undefined once the sesh has closed), the settings,
 * and requests to give its terminal the keyboard.
 */
export function useFloatingSesh(seshId: string): { openSesh?: OpenSesh; settings?: Settings } {
  const [openSesh, setOpenSesh] = useState<OpenSesh>()
  const [settings, setSettings] = useState<Settings>()

  useEffect(() => {
    const { seshes, settings: settingsApi, terminal } = window.sesh
    const unsubscribers = [
      syncFromMain(seshes.onChanged, seshes.list, (open) => setOpenSesh(open.find(({ sesh }) => sesh.id === seshId))),
      syncFromMain(settingsApi.onChanged, settingsApi.get, setSettings),
      terminal.onFocus(focusTab),
    ]
    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe()
    }
  }, [seshId])

  return { openSesh, settings }
}
