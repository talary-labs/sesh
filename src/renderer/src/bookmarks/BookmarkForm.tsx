import { BookmarkPlus, Check, FolderPlus, Wand2, X } from 'lucide-react'
import { useId, useState, type ReactNode, type SyntheticEvent } from 'react'
import { applySuggestion, suggestBlanks } from '../../../shared/bookmarks/suggest'
import { MAX_PINNED, type BookmarkDraft, type SaveBookmarkResult } from '../../../shared/bookmarks/types'
import { folderKey } from '../../../shared/folders'
import styles from './BookmarksDialog.module.css'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'

interface BookmarkFormProps {
  draft: BookmarkDraft
  /** The shown sesh's folder, offered as a folder for the bookmark. */
  seshFolder?: string
  onSaved: () => void
  onClose: () => void
}

type Problem = Extract<SaveBookmarkResult, { outcome: 'problem' }>

/** Adds a bookmark or changes one: name, address with blanks, tags, folders and pin. */
export function BookmarkForm({ draft: initial, seshFolder, onSaved, onClose }: BookmarkFormProps) {
  const [draft, setDraft] = useState(initial)
  const [tagsText, setTagsText] = useState(initial.tags.join(', '))
  const [problem, setProblem] = useState<Problem | null>(null)
  const ids = { name: useId(), address: useId(), tags: useId(), pinned: useId() }
  const suggestions = suggestBlanks(draft.address)
  const editing = initial.id !== undefined

  const submit = async (event: SyntheticEvent): Promise<void> => {
    event.preventDefault()
    const tags = tagsText.split(',')
    const result = await window.sesh.bookmarks.save({ ...draft, tags })
    if (result.outcome === 'saved') onSaved()
    else setProblem(result)
  }

  const addFolder = (folder: string): void => {
    if (draft.folders.some((f) => folderKey(f) === folderKey(folder))) return
    setDraft({ ...draft, folders: [...draft.folders, folder] })
  }
  const pickFolder = async (): Promise<void> => {
    const folder = await window.sesh.bookmarks.pickFolder()
    if (folder) addFolder(folder)
  }
  const fieldProblem = (field: Problem['field']): string | undefined =>
    problem?.field === field ? problem.message : undefined

  return (
    <Dialog
      title={editing ? `Change ${initial.name}` : 'Add a bookmark'}
      icon={BookmarkPlus}
      wide
      onClose={onClose}
      actions={
        <>
          <Button icon={X} label="Cancel" tooltip="Close without saving (Esc)" onClick={onClose} />
          <Button
            icon={Check}
            label="Save"
            tooltip="Save the bookmark (Enter)"
            variant="primary"
            type="submit"
            form="bookmark-form"
          />
        </>
      }
    >
      <form id="bookmark-form" onSubmit={(event) => void submit(event)}>
        <Field
          label="Name"
          htmlFor={ids.name}
          help="What you and the agent call it, such as Deskly ticket."
          problem={fieldProblem('name')}
        >
          <input
            id={ids.name}
            autoFocus
            className={styles.input}
            value={draft.name}
            aria-invalid={problem?.field === 'name'}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </Field>

        <Field
          label="Address"
          htmlFor={ids.address}
          help="Put a part that changes in braces, such as {ticket}: it is asked for when the bookmark opens. Give it a default with {org=my-org}. Blanks can go in the path, query or fragment, not in the site name."
          problem={fieldProblem('address')}
        >
          <input
            id={ids.address}
            className={`${styles.input} ${styles.mono}`}
            value={draft.address}
            aria-invalid={problem?.field === 'address'}
            onChange={(event) => setDraft({ ...draft, address: event.target.value })}
          />
          {suggestions.length > 0 && (
            <div className={styles.chips}>
              {suggestions.map((suggestion) => (
                <Button
                  key={suggestion.start}
                  icon={Wand2}
                  label={`Make ${suggestion.value} a blank {${suggestion.name}}`}
                  tooltip="Replace this part of the address with a blank, asked for when the bookmark opens"
                  onClick={() => setDraft({ ...draft, address: applySuggestion(draft.address, suggestion) })}
                />
              ))}
            </div>
          )}
        </Field>

        <Field
          label="Tags"
          htmlFor={ids.tags}
          help="Words to find it by, separated by commas, such as ado, support."
          problem={fieldProblem('tags')}
        >
          <input
            id={ids.tags}
            className={styles.input}
            value={tagsText}
            onChange={(event) => setTagsText(event.target.value)}
          />
        </Field>

        <Field
          label="Folders"
          help="A bookmark with folders shows only in seshes in those folders or below them, listed first there."
          problem={fieldProblem('folders')}
        >
          {draft.folders.length > 0 ? (
            <ul className={styles.folders} aria-label="Folders this bookmark belongs to">
              {draft.folders.map((folder) => (
                <li key={folder} className={styles.folder}>
                  <span title={folder}>{folder}</span>
                  <Button
                    icon={X}
                    tooltip={`Take ${folder} out of this bookmark's folders`}
                    onClick={() => setDraft({ ...draft, folders: draft.folders.filter((f) => f !== folder) })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <span className={styles.help}>None: it shows in every sesh.</span>
          )}
          <div className={styles.chips}>
            <Button
              icon={FolderPlus}
              label="Add folder..."
              tooltip="Choose a folder this bookmark belongs to"
              onClick={() => void pickFolder()}
            />
            {seshFolder && !draft.folders.some((f) => folderKey(f) === folderKey(seshFolder)) && (
              <Button
                icon={FolderPlus}
                label="Add this sesh's folder"
                tooltip={`Add ${seshFolder}`}
                onClick={() => addFolder(seshFolder)}
              />
            )}
          </div>
        </Field>

        <Field
          help={`A pinned bookmark is a button beside Terminal and Markdown. Up to ${MAX_PINNED} can be pinned.`}
          problem={fieldProblem('pinned')}
        >
          <label className={styles.checkbox} htmlFor={ids.pinned}>
            <input
              id={ids.pinned}
              type="checkbox"
              checked={draft.pinned}
              onChange={(event) => setDraft({ ...draft, pinned: event.target.checked })}
            />
            Pin to the + menu of the tab bar
          </label>
        </Field>
      </form>
    </Dialog>
  )
}

interface FieldProps {
  /** The field's name above it; left out when the control carries its own, such as a checkbox. */
  label?: string
  /** The control the label names, when it is one control. */
  htmlFor?: string
  help: string
  problem: string | undefined
  children: ReactNode
}

/** One field of the form: its name, the control, a line of help, and what is wrong with it when saving failed. */
function Field({ label, htmlFor, help, problem, children }: FieldProps) {
  return (
    <div className={styles.field}>
      {label &&
        (htmlFor ? (
          <label className={styles.label} htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <span className={styles.label}>{label}</span>
        ))}
      {children}
      <span className={styles.help}>{help}</span>
      {problem && <span className={styles.problem}>{problem}</span>}
    </div>
  )
}
