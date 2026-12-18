import { useShallow } from 'zustand/react/shallow'
import { requestClose } from '../actions'
import { SeshView } from '../sesh/SeshView'
import { showableHere, shownSplit, useAppStore } from '../store'
import { SplitLayout } from './SplitLayout'
import styles from './Split.module.css'

/**
 * The seshes this window can show, each drawn once: the shown one alone, or the panes of the shown split. Seshes of a
 * split that floats are drawn in that split's window only.
 */
export function SeshPanes() {
  const {
    seshes,
    shownSeshId,
    split,
    floatingTabIds,
    settings,
    dialogOpen,
    webWindows,
    agentRequests,
    bookmarks,
    bookmarkSuggestions,
  } = useAppStore(
    useShallow((state) => ({
      seshes: state.seshes,
      shownSeshId: state.shownSeshId,
      split: shownSplit(state),
      floatingTabIds: state.floatingTabIds,
      settings: state.settings,
      dialogOpen: state.dialog !== null || state.notices.length > 0 || state.arrivedIds.length > 0,
      webWindows: state.webWindows,
      agentRequests: state.agentRequests,
      bookmarks: state.bookmarks,
      bookmarkSuggestions: state.bookmarkSuggestions,
    })),
  )
  const here = useAppStore(useShallow((state) => state.seshes.filter(({ sesh }) => showableHere(state, sesh.id))))
  if (!settings) return null
  return (
    <>
      {seshes.length > 0 && here.length === 0 && (
        <p className={styles.allFloat} data-all-float>
          Every open sesh is in a split that floats in a window of its own. Click one in the Active section to bring its
          window forward, dock a split back with the button at the top of its window, or start a new sesh.
        </p>
      )}
      <SplitLayout seshes={here} shownSeshId={shownSeshId} split={split}>
        {(openSesh, placement) => (
          <SeshView
            key={openSesh.sesh.id}
            openSesh={openSesh}
            shown={placement.shown}
            pane={placement.pane}
            takesKeyboard={openSesh.sesh.id === shownSeshId && !dialogOpen}
            floatingTabIds={floatingTabIds}
            settings={settings}
            webWindows={webWindows.filter(({ seshId }) => seshId === openSesh.sesh.id)}
            bookmarks={bookmarks}
            agentRequests={agentRequests.filter(({ seshId }) => seshId === openSesh.sesh.id)}
            suggestion={bookmarkSuggestions.find(({ seshId }) => seshId === openSesh.sesh.id)}
            onClose={() => void requestClose(openSesh.sesh.id)}
          />
        )}
      </SplitLayout>
    </>
  )
}
