import { ArrowLeft, ArrowRight, ExternalLink, ImageOff, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  NOTES_WEB_PAGE,
  allEntries,
  firstToShow,
  noteKey,
  notePictureUrl,
  picturePath,
  type NoteEntry,
  type NoteType,
  type WhatsNew,
} from '../../../shared/release-notes'
import { quietly } from '../actions'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { wrapIndex } from '../key-input'
import { decodeOrKeep, linkTarget, safeUrl } from '../markdown/markdown-links'
import documentStyles from '../markdown/MarkdownView.module.css'
import styles from './WhatsNewDialog.module.css'

const REMARK_PLUGINS = [remarkGfm]

/** A feature's page as loaded: its text, or null when it could not be had. */
interface LoadedPage {
  key: string
  text: string | null
}

/** What each type of entry is, for its tooltip. */
const TYPE_MEANS: Record<NoteType, string> = {
  Feature: 'something new',
  Improvement: 'something that was there and is better now',
  Fix: 'something that went wrong and is put right',
}

/** The small label saying what an entry is. Its words tell the types apart; its look only helps. */
function TypeLabel({ type }: { type: NoteType }) {
  return (
    <span className={styles.type} data-note-type={type}>
      {type}
    </span>
  )
}

function openLink(address: string): void {
  quietly('open the link', window.sesh.whatsNew.openLink(address))
}

/**
 * What changed in sesh, release by release: the features at the left, newest first, and the chosen feature's page
 * with its pictures at the right. Opens on the newest feature not seen yet.
 */
export function WhatsNewDialog({ onClose }: { onClose: () => void }) {
  const [loaded, setLoaded] = useState<WhatsNew>()
  const [chosen, setChosen] = useState<NoteEntry>()
  const [page, setPage] = useState<LoadedPage>()
  /** The features looked at in this dialog, on top of those seen before it opened. */
  const [visited, setVisited] = useState<string[]>([])
  const [large, setLarge] = useState<{ source: string; alt: string }>()

  useEffect(() => {
    let current = true
    window.sesh.whatsNew.open().then(
      (opened) => {
        if (!current) return
        setLoaded(opened)
        if (opened.state === 'shown') setChosen(firstToShow(opened.releases, opened.seen))
      },
      () => current && setLoaded({ state: 'unavailable' }),
    )
    return () => {
      current = false
    }
  }, [])

  const chosenKey = chosen ? noteKey(chosen) : undefined
  useEffect(() => {
    if (!chosen) return
    let current = true
    const key = noteKey(chosen)
    quietly('remember the feature as seen', window.sesh.whatsNew.seen(chosen.version, chosen.file))
    window.sesh.whatsNew.page(chosen.version, chosen.file).then(
      (text) => current && setPage({ key, text }),
      () => current && setPage({ key, text: null }),
    )
    return () => {
      current = false
    }
    // The page is loaded once for each feature chosen, not again when the same one is drawn anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenKey])

  const entries = useMemo(() => (loaded?.state === 'shown' ? allEntries(loaded.releases) : []), [loaded])
  /** The chosen feature's page, once it is the one loaded. */
  const shownPage = page !== undefined && page.key === chosenKey ? page : undefined
  const index = chosen ? entries.findIndex((entry) => noteKey(entry) === chosenKey) : -1
  const choose = (entry: NoteEntry): void => {
    if (chosen) setVisited((before) => [...before, noteKey(chosen)])
    setLarge(undefined)
    setChosen(entry)
  }
  const go = (step: 1 | -1): void => {
    const next = entries[wrapIndex(Math.max(index, 0), step, entries.length)]
    if (next && entries.length > 1) choose(next)
  }
  // The arrow keys work wherever the keyboard is in the dialog, on a button below the page too.
  const keys = useRef({ go, large: large !== undefined })
  useEffect(() => {
    keys.current = { go, large: large !== undefined }
  })
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      const arrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      // Up and down go through the list while the keyboard is in it, and scroll the page while it is there.
      const inList = event.target instanceof Element && event.target.closest('[data-whats-new-list]') !== null
      if (!arrow && !(inList && (event.key === 'ArrowUp' || event.key === 'ArrowDown'))) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || keys.current.large) return
      event.preventDefault()
      keys.current.go(event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const seenBefore = loaded?.state === 'shown' ? loaded.seen : []
  const isNew = (entry: NoteEntry): boolean => {
    const key = noteKey(entry)
    return key !== chosenKey && !seenBefore.includes(key) && !visited.includes(key)
  }

  return (
    <Dialog
      title="What's new"
      icon={Sparkles}
      large
      // Esc closes a picture shown large first, then the dialog.
      onClose={() => (large ? setLarge(undefined) : onClose())}
      actions={
        <>
          {entries.length > 0 && (
            <span className={styles.position} data-whats-new-position>
              {index + 1} of {entries.length}
            </span>
          )}
          <Button
            icon={ArrowLeft}
            label="Previous"
            tooltip="Show the note before this one in the list (Left arrow)"
            disabled={entries.length < 2}
            onClick={() => go(-1)}
          />
          <Button
            icon={ArrowRight}
            label="Next"
            tooltip="Show the next note in the list (Right arrow)"
            disabled={entries.length < 2}
            onClick={() => go(1)}
          />
          <Button icon={X} label="Close" tooltip="Close What's new (Esc)" onClick={onClose} />
        </>
      }
    >
      <div className={styles.layout} data-whats-new={loaded?.state ?? 'loading'}>
        {loaded === undefined && <p className={styles.message}>Loading what is new…</p>}
        {loaded?.state === 'unavailable' && <Unavailable />}
        {loaded?.state === 'shown' && (
          <>
            <nav className={styles.list} aria-label="Release notes, by release" data-whats-new-list>
              {loaded.releases.map((release) => (
                <section key={release.version} aria-label={`Release ${release.version}`}>
                  <h3 className={styles.release}>{release.version}</h3>
                  {release.features.map((entry) => {
                    const key = noteKey(entry)
                    return (
                      <button
                        key={key}
                        type="button"
                        className={styles.entry}
                        aria-current={key === chosenKey}
                        data-note={key}
                        data-new={isNew(entry)}
                        title={`${entry.type}, ${TYPE_MEANS[entry.type]}. ${entry.title}: ${entry.summary}${entry.changed ? `\nThis one ${entry.changed === 'changed' ? 'changed how something works' : entry.changed}` : ''}${isNew(entry) ? '\nNot looked at yet' : ''}`}
                        // The chosen entry takes the keyboard as the dialog opens, so the arrow keys work at once.
                        autoFocus={key === chosenKey}
                        onClick={() => choose(entry)}
                      >
                        <span className={styles.entryLine}>
                          <TypeLabel type={entry.type} />
                          <span className={styles.entryTitle}>{entry.title}</span>
                          {isNew(entry) && <span className={styles.newDot} aria-label="Not looked at yet" />}
                        </span>
                        {entry.changed && <span className={styles.changed}>{entry.changed}</span>}
                      </button>
                    )
                  })}
                </section>
              ))}
            </nav>
            <div className={styles.page} data-whats-new-page={shownPage ? chosenKey : ''}>
              {loaded.fromCopy && (
                <p className={styles.copyNote} role="status">
                  The release notes could not be loaded now. This is the copy sesh kept.
                </p>
              )}
              {entries.length === 0 && <p className={styles.message}>This version of sesh has no release notes.</p>}
              {chosen && shownPage && shownPage.text !== null && (
                <article className={`${documentStyles.document} ${styles.document}`}>
                  <Markdown
                    remarkPlugins={REMARK_PLUGINS}
                    urlTransform={safeUrl}
                    components={pageParts(chosen, setLarge)}
                  >
                    {shownPage.text}
                  </Markdown>
                </article>
              )}
              {chosen && shownPage?.text === null && (
                <p className={styles.message}>
                  This page could not be loaded, and sesh has no copy of it yet. <NotesLink />
                </p>
              )}
            </div>
          </>
        )}
        {large && (
          <button
            type="button"
            className={styles.large}
            data-whats-new-large
            title="Click, or press Esc, to make the picture small again"
            onClick={() => setLarge(undefined)}
          >
            <img src={large.source} alt={large.alt} />
          </button>
        )}
      </div>
    </Dialog>
  )
}

/** Said when the notes cannot be loaded and sesh kept no copy: why, and where they are. */
function Unavailable() {
  return (
    <div className={styles.message} role="status">
      <p>
        The release notes could not be loaded, and sesh has no copy of them yet. They come from the internet the first
        time; after that sesh keeps a copy and opens them with no connection.
      </p>
      <p>
        <NotesLink />
      </p>
    </div>
  )
}

function NotesLink() {
  return (
    <Button
      icon={ExternalLink}
      label="Open the release notes on GitHub"
      tooltip={`Open ${NOTES_WEB_PAGE} in your browser`}
      onClick={() => openLink(NOTES_WEB_PAGE)}
    />
  )
}

/**
 * How the parts of a page that can act are drawn: a web link opens in the browser, any other link is plain text, and
 * only the page's own pictures are loaded.
 */
function pageParts(
  { version, type }: NoteEntry,
  showLarge: (picture: { source: string; alt: string }) => void,
): Components {
  return {
    // The page's title, with what the note is beside it.
    h1: ({ children }) => (
      <h1 className={styles.title}>
        <TypeLabel type={type} />
        <span>{children}</span>
      </h1>
    ),
    a: ({ href, children }) => {
      const target = linkTarget(href, '')
      if (target.kind !== 'web') return <span>{children}</span>
      const follow = (event: MouseEvent): void => {
        event.preventDefault()
        openLink(target.url)
      }
      return (
        <a href={target.url} title={`Open ${target.url} in your browser`} onClick={follow}>
          {children}
        </a>
      )
    },
    img: ({ src, alt }) => {
      const source = decodeOrKeep(typeof src === 'string' ? src : '')
      const description = alt ?? ''
      if (!picturePath(version, source)) {
        return (
          <span className={documentStyles.missingPicture} title="Only the release notes' own pictures are shown">
            <ImageOff size={14} aria-hidden />
            {description || 'Picture'}
          </span>
        )
      }
      const url = notePictureUrl(version, source)
      return (
        <button
          type="button"
          className={styles.picture}
          title="Show this picture large"
          onClick={() => showLarge({ source: url, alt: description })}
        >
          <img src={url} alt={description} />
        </button>
      )
    },
  }
}
