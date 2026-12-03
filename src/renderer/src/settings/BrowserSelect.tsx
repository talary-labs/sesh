import { BROWSERS, isBrowserId, type BrowserId } from '../../../shared/browsers'
import styles from './SettingsDialog.module.css'

interface BrowserSelectProps {
  id: string
  /** The browsers installed; null until the main process has said. */
  browsers: BrowserId[] | null
  /** Whether `value` is a browser no longer installed. */
  missing: boolean
  value: BrowserId
  onChange: (value: BrowserId) => void
}

/** The installed browsers, with a chosen browser that is gone kept in the list. */
export function BrowserSelect({ id, browsers, missing, value, onChange }: BrowserSelectProps) {
  return (
    <select
      id={id}
      className={styles.input}
      value={value}
      disabled={browsers === null}
      title="The browser a sesh's web pages open in"
      onChange={(event) => {
        if (isBrowserId(event.target.value)) onChange(event.target.value)
      }}
    >
      {browsers === null && <option value={value}>Looking for browsers…</option>}
      {browsers?.map((browser) => (
        <option key={browser} value={browser}>
          {BROWSERS[browser].name}
        </option>
      ))}
      {missing && <option value={value}>{BROWSERS[value].name} (not installed)</option>}
    </select>
  )
}
