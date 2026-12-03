import '@xterm/xterm/css/xterm.css'
import './global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FLOAT_QUERY_KEY } from '../../shared/floating'
import { TAG_QUERY_KEY } from '../../shared/web'
import { App } from './App'
import { FloatingApp } from './floating/FloatingApp'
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

// Floating windows and web window tags are this same page, with the id of what they show in their address.
const query = new URLSearchParams(window.location.search)
const floatingTabId = query.get(FLOAT_QUERY_KEY)
const tagWindowId = query.get(TAG_QUERY_KEY)

function Root() {
  if (tagWindowId) return <TagApp windowId={tagWindowId} />
  if (floatingTabId) return <FloatingApp tabId={floatingTabId} />
  return <App />
}

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
