import { BringToFront, PictureInPicture2, SquareArrowDownLeft } from 'lucide-react'
import { isConversationTab, isMarkdownTab, seshIdOfTab } from '../../../shared/tabs'
import { dock, showSesh } from '../actions'
import { shortcutKey } from '../shortcuts'
import { Button } from '../components/Button'
import styles from './FloatingNotice.module.css'

/** Takes the place of a tab in the main window while the tab floats in a window of its own. */
export function FloatingNotice({ tabId }: { tabId: string }) {
  let text = 'This terminal is in its own window. It carries on there; closing that window brings it back here.'
  if (isConversationTab(tabId)) {
    text =
      "This sesh's terminal is in its own window. Its conversation carries on there; closing that window brings it back here."
  } else if (isMarkdownTab(tabId)) {
    text = 'This Markdown file is in its own window. Closing that window brings it back here.'
  }
  return (
    <div className={styles.notice}>
      <PictureInPicture2 size={32} className={styles.icon} aria-hidden />
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>
        <Button
          icon={BringToFront}
          label="Bring forward"
          tooltip="Bring the floating window to the front and type there"
          variant="primary"
          onClick={() => showSesh(seshIdOfTab(tabId), { focus: true })}
        />
        <Button
          icon={SquareArrowDownLeft}
          label="Dock back"
          tooltip={`Put it back into this window (${shortcutKey('float-sesh')})`}
          onClick={() => dock(tabId)}
        />
      </div>
    </div>
  )
}
