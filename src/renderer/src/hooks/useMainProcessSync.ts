import { useEffect } from 'react'
import { loadInstalledBrowsers, reportShownChanges, showRequested, showRestored } from '../actions'
import { useAppStore } from '../store'
import { syncFromMain } from '../sync-from-main'
import { focusTab } from '../terminal/focus-registry'

/**
 * Keeps the app store in step with the main process, and reports back a shown sesh the store changes by itself. The
 * sesh shown when sesh last stopped is shown again once it is restored.
 */
export function useMainProcessSync(): void {
  useEffect(() => {
    const {
      setSeshes,
      setFloatingTabIds,
      setSplits,
      setSettings,
      setListEntries,
      setListLayout,
      setPins,
      addNotices,
      openDialog,
      setMemory,
      setWebWindows,
      setAgentRequests,
      setBookmarks,
      setBookmarkSuggestions,
      setNotifications,
      setDoNotDisturb,
      addArrived,
    } = useAppStore.getState()
    const {
      seshes,
      floating,
      splits,
      settings,
      list,
      pins,
      app,
      terminal,
      web,
      agentRequests,
      bookmarks,
      bookmarkSuggestions,
      notifications,
      doNotDisturb,
    } = window.sesh
    const unsubscribers = [
      syncFromMain(list.onChanged, list.entries, setListEntries),
      syncFromMain(list.onLayoutChanged, list.layout, setListLayout),
      syncFromMain(pins.onChanged, pins.list, setPins),
      syncFromMain(seshes.onChanged, seshes.list, setSeshes),
      syncFromMain(floating.onChanged, floating.list, setFloatingTabIds),
      syncFromMain(splits.onChanged, splits.list, setSplits),
      syncFromMain(settings.onChanged, settings.get, setSettings),
      syncFromMain(web.onChanged, web.list, setWebWindows),
      syncFromMain(agentRequests.onChanged, agentRequests.list, setAgentRequests),
      syncFromMain(bookmarks.onChanged, bookmarks.list, setBookmarks),
      syncFromMain(bookmarkSuggestions.onChanged, bookmarkSuggestions.list, setBookmarkSuggestions),
      syncFromMain(notifications.onChanged, notifications.list, setNotifications),
      syncFromMain(doNotDisturb.onChanged, doNotDisturb.state, setDoNotDisturb),
      doNotDisturb.onEnded((ended) => {
        addArrived(ended)
        // Shown here, so main need not keep it for a window that starts later.
        void doNotDisturb.takeEnded()
      }),
      seshes.onShowRequested(showRequested),
      reportShownChanges(),
      app.onNotice((message) => addNotices([message])),
      app.onCloseRequested((question) => openDialog({ kind: 'close-sesh', question })),
      app.onUpdateWaiting(() => openDialog({ kind: 'update-waiting' })),
      seshes.onMemory(setMemory),
      terminal.onFocus(focusTab),
    ]
    loadInstalledBrowsers()
    void app.notices().then(addNotices)
    // A list that was due before this window listened.
    void doNotDisturb.takeEnded().then((ended) => ended && addArrived(ended))
    void seshes.shown().then(showRestored, () => undefined)
    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe()
    }
  }, [])
}
