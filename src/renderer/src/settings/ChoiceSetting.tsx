import styles from './SettingsDialog.module.css'

/** One choice of a select setting, as the select names it and as its help explains it. */
export interface ChoiceOption<T extends string> {
  value: T
  label: string
  /** What the choice does; choices that need no words leave it out. */
  help?: string
}

interface ChoiceSettingProps<T extends string> {
  id: string
  label: string
  help: string
  options: ChoiceOption<T>[]
  value: T
  onChange: (value: T) => void
  /** The select's tooltip. */
  tooltip?: string
}

/** A setting picked from a few choices: a select, a line on what it governs, and what each choice does. */
export function ChoiceSetting<T extends string>({
  id,
  label,
  help,
  options,
  value,
  onChange,
  tooltip,
}: ChoiceSettingProps<T>) {
  const explained = options.filter((option) => option.help)
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={styles.input}
        value={value}
        title={tooltip}
        onChange={(event) => {
          const picked = options.find((option) => option.value === event.target.value)
          if (picked) onChange(picked.value)
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className={styles.help}>{help}</span>
      {explained.length > 0 && (
        <ul className={styles.choices}>
          {explained.map((option) => (
            <li key={option.value} className={styles.help}>
              <strong>{option.label}:</strong> {option.help}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
