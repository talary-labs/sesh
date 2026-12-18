import '@xterm/xterm/css/xterm.css'
import './global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FLOAT_QUERY_KEY, FLOAT_SPLIT_PREFIX } from '../../shared/floating'
import { TAG_QUERY_KEY } from '../../shared/web'
import { App } from './App'
import { FloatingApp } from './floating/FloatingApp'
import { FloatingSplitApp } from './floating/FloatingSplitApp'
import { useAppStore } from './store'
import { TagApp } from './tag/TagApp'

// Files dropped where nothing takes them must not open in the window. A terminal that takes them prevents this first.
document.addEventListener('dragover', (event) => {
  if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'none'
})
document.addEventListener('drop', (event) => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
})

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

// Floating windows, of a tab or of a whole split, and web window tags are this same page, with the id of what they
// show in their address.
const query = new URLSearchParams(window.location.search)
const floating = query.get(FLOAT_QUERY_KEY)
const floatingSplitId = floating?.startsWith(FLOAT_SPLIT_PREFIX) ? floating.slice(FLOAT_SPLIT_PREFIX.length) : null
const floatingTabId = floatingSplitId === null ? floating : null
// Known before anything is drawn, so this window never shows a sesh of another window for a moment.
if (floatingSplitId !== null) useAppStore.setState({ ownSplitId: floatingSplitId })
const tagWindowId = query.get(TAG_QUERY_KEY)

function Root() {
  if (tagWindowId) return <TagApp windowId={tagWindowId} />
  if (floatingSplitId !== null) return <FloatingSplitApp splitId={floatingSplitId} />
  if (floatingTabId) return <FloatingApp tabId={floatingTabId} />
  return <App />
}

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
