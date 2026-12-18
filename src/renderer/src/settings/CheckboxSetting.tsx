import { useId, type ReactNode } from 'react'
import styles from './SettingsDialog.module.css'

interface CheckboxSettingProps {
  label: string
  checked: boolean
  /** For a setting that another one switches off. */
  disabled?: boolean
  onChange: (checked: boolean) => void
  /** What turning it on does. */
  children: ReactNode
}

/** A setting that is on or off: a checkbox with its label, and its help below. */
export function CheckboxSetting({ label, checked, disabled = false, onChange, children }: CheckboxSettingProps) {
  const id = useId()
  return (
    <>
      <label className={styles.checkbox} htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      <span className={styles.help}>{children}</span>
    </>
  )
}
