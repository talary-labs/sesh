import { useId, type ReactNode } from 'react'
import styles from './SettingsDialog.module.css'

interface CheckboxSettingProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** What turning it on does. */
  children: ReactNode
}

/** A setting that is on or off: a checkbox with its label, and its help below. */
export function CheckboxSetting({ label, checked, onChange, children }: CheckboxSettingProps) {
  const id = useId()
  return (
    <>
      <label className={styles.checkbox} htmlFor={id}>
        <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        {label}
      </label>
      <span className={styles.help}>{children}</span>
    </>
  )
}
