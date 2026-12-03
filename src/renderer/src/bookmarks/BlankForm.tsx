import { ArrowLeft, Globe } from 'lucide-react'
import { useId, useState, type SyntheticEvent } from 'react'
import type { BookmarkItem } from '../../../shared/bookmarks/types'
import styles from './BookmarkSearch.module.css'
import { Button } from '../components/Button'

interface BlankFormProps {
  item: BookmarkItem
  /** Values known already, such as from the search words or the last time. */
  values: Record<string, string>
  onOpen: (values: Record<string, string>) => void
  onBack: () => void
}

/** Asks for a smart address's blanks, one field each, filled from what is known, then the defaults. */
export function BlankForm({ item, values, onOpen, onBack }: BlankFormProps) {
  const [filled, setFilled] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      item.blanks.map((blank) => [
        blank.name,
        values[blank.name] ?? item.lastValues[blank.name] ?? blank.default ?? '',
      ]),
    ),
  )
  const [empty, setEmpty] = useState<string[]>([])
  const formId = useId()

  const submit = (event: SyntheticEvent): void => {
    event.preventDefault()
    const missing = item.blanks.filter(({ name }) => !(filled[name] ?? '').trim()).map(({ name }) => name)
    setEmpty(missing)
    if (missing.length === 0) onOpen(filled)
  }

  return (
    <form id={formId} className={styles.form} onSubmit={submit} aria-label={`Blanks of ${item.name}`}>
      <p className={styles.formTitle}>
        Fill in the blanks of <strong>{item.name}</strong>, then press Enter.
      </p>
      {item.blanks.map((blank, at) => (
        <label key={blank.name} className={styles.field}>
          <span className={styles.fieldName}>{blank.name}</span>
          <input
            autoFocus={at === item.blanks.findIndex(({ name }) => !(filled[name] ?? ''))}
            className={styles.input}
            data-invalid={empty.includes(blank.name)}
            aria-invalid={empty.includes(blank.name)}
            title={blank.default === undefined ? `The value of ${blank.name}` : `Default: ${blank.default}`}
            value={filled[blank.name] ?? ''}
            onChange={(event) => setFilled({ ...filled, [blank.name]: event.target.value })}
          />
          {empty.includes(blank.name) && <span className={styles.invalid}>Fill in {blank.name}</span>}
        </label>
      ))}
      <div className={styles.formActions}>
        <Button icon={ArrowLeft} label="Back" tooltip="Back to the search" onClick={onBack} />
        <Button
          icon={Globe}
          label="Open"
          tooltip="Open the page in this sesh (Enter)"
          variant="primary"
          type="submit"
        />
      </div>
    </form>
  )
}
