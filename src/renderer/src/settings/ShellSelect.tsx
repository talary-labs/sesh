import type { ShellList } from '../../../shared/shells'
import styles from './SettingsDialog.module.css'

interface ShellSelectProps {
  id: string
  shells: ShellList | null
  /** The chosen shell's id; empty lets sesh choose. */
  value: string
  onChange: (value: string) => void
}

/** The installed shells, with "chosen by sesh" first and a chosen shell that is gone kept in the list. */
export function ShellSelect({ id, shells, value, onChange }: ShellSelectProps) {
  const missing = shells !== null && value !== '' && !shells.shells.some((shell) => shell.id === value)
  return (
    <select
      id={id}
      className={styles.input}
      value={value}
      disabled={shells === null}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">
        {shells ? `Chosen by sesh: ${shellName(shells, shells.automaticId)}` : 'Looking for shells…'}
      </option>
      {shells?.shells.map((shell) => (
        <option key={shell.id} value={shell.id}>
          {shell.name}
        </option>
      ))}
      {missing && <option value={value}>{shells.missingChoice ?? value} (not found)</option>}
    </select>
  )
}

export function shellName(list: ShellList, id: string): string {
  return list.shells.find((shell) => shell.id === id)?.name ?? 'the first shell found'
}
