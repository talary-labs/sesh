import { FileQuestion, FileWarning, ImageOff } from 'lucide-react'
import {
  Children,
  createContext,
  useContext,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { markdownImageUrl, readableSize, type MarkdownContent } from '../../../shared/markdown'
import { seshIdOfTab } from '../../../shared/tabs'
import { ask, openWebPage } from '../actions'
import { decodeOrKeep, folderOf, headingSlug, linkTarget, linkTooltip, safeUrl } from './markdown-links'
import { registerTabFocus } from '../terminal/focus-registry'
import styles from './MarkdownView.module.css'

const REMARK_PLUGINS = [remarkGfm]

/** The stamp of the file's last write, so its pictures load again after it is written, without redrawing the rest. */
const FileStamp = createContext('')

interface MarkdownViewProps {
  tabId: string
  /** Whether it takes the keyboard, so the user can scroll with the keys at once. */
  focused: boolean
}

/** A Markdown tab: its file formatted, kept up to date as the file changes, or why it cannot be shown. */
export function MarkdownView({ tabId, focused }: MarkdownViewProps) {
  const [content, setContent] = useState<MarkdownContent | null>()
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current = true
    const unsubscribe = window.sesh.markdown.onChanged((changedTabId, next) => {
      if (changedTabId === tabId) setContent(next)
    })
    window.sesh.markdown.read(tabId).then(
      (first) => current && setContent((shown) => shown ?? first),
      (error: unknown) => console.warn('Could not read the Markdown file:', error),
    )
    return () => {
      current = false
      unsubscribe()
    }
  }, [tabId])

  useEffect(() => registerTabFocus(tabId, () => scroller.current?.focus()), [tabId])
  useEffect(() => {
    if (focused) scroller.current?.focus()
  }, [focused])

  return (
    <div ref={scroller} className={styles.view} tabIndex={-1} data-markdown-tab-id={tabId}>
      {content && <Shown tabId={tabId} content={content} scroller={scroller} />}
    </div>
  )
}

function Shown({
  tabId,
  content,
  scroller,
}: {
  tabId: string
  content: MarkdownContent
  scroller: RefObject<HTMLDivElement | null>
}) {
  const folder = folderOf(content.path)
  // Made once per file, so an update of the text redraws in place and the reader keeps their place.
  const drawn = useMemo(() => components(tabId, folder, scroller), [tabId, folder, scroller])
  if (content.state === 'missing') {
    return (
      <Problem icon={FileQuestion} title="The file cannot be found">
        <code>{content.path}</code> was deleted or moved. This tab shows it again when it is back.
      </Problem>
    )
  }
  if (content.state === 'too-large') {
    return (
      <Problem icon={FileWarning} title="The file is too large to show">
        <code>{content.path}</code> is {readableSize(content.bytes)}, far more than a document a person reads.
      </Problem>
    )
  }
  if (content.state === 'unreadable') {
    return (
      <Problem icon={FileWarning} title="The file cannot be read">
        <code>{content.path}</code>: {content.message}
      </Problem>
    )
  }
  return (
    <article className={styles.document}>
      <FileStamp.Provider value={content.stamp}>
        <Markdown remarkPlugins={REMARK_PLUGINS} urlTransform={safeUrl} components={drawn}>
          {content.text}
        </Markdown>
      </FileStamp.Provider>
    </article>
  )
}

function Problem({ icon: Icon, title, children }: { icon: typeof FileWarning; title: string; children: ReactNode }) {
  return (
    <div className={styles.problem} role="status">
      <Icon size={32} aria-hidden />
      <p className={styles.problemTitle}>{title}</p>
      <p>{children}</p>
    </div>
  )
}

/** How the parts of the file that can act are drawn: links, pictures, and headings links can scroll to. */
function components(tabId: string, folder: string, scroller: RefObject<HTMLDivElement | null>): Components {
  const seshId = seshIdOfTab(tabId)
  const heading =
    (Tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') =>
    ({ children, node: _node, ...rest }: ComponentPropsWithoutRef<'h1'> & { node?: unknown }) => (
      <Tag {...rest} data-heading={headingSlug(textOf(children))}>
        {children}
      </Tag>
    )
  return {
    h1: heading('h1'),
    h2: heading('h2'),
    h3: heading('h3'),
    h4: heading('h4'),
    h5: heading('h5'),
    h6: heading('h6'),
    a: ({ href, children }) => {
      const target = linkTarget(href, folder)
      const follow = (event: MouseEvent): void => {
        event.preventDefault()
        if (target.kind === 'web') void openWebPage(seshId, target.url)
        else if (target.kind === 'markdown') void ask(() => window.sesh.markdown.open(seshId, target.path))
        else if (target.kind === 'heading') {
          scroller.current?.querySelector(`[data-heading="${CSS.escape(target.slug)}"]`)?.scrollIntoView()
        }
      }
      const followable = target.kind !== 'none' && target.kind !== 'local'
      return (
        <a
          href={followable ? (href ?? '') : undefined}
          title={linkTooltip(target)}
          className={followable ? undefined : styles.deadLink}
          onClick={follow}
        >
          {children}
        </a>
      )
    },
    img: ({ src, alt }) => <Picture tabId={tabId} source={typeof src === 'string' ? src : ''} alt={alt ?? ''} />,
  }
}

/** A picture from the file's folder or the sesh's folder; any other shows its description instead. */
function Picture({ tabId, source, alt }: { tabId: string; source: string; alt: string }) {
  const stamp = useContext(FileStamp)
  // A picture that failed is tried again once the file is written again.
  const [failedAt, setFailedAt] = useState<string>()
  const failed = failedAt === stamp
  const target = linkTarget(source, '')
  const local = target.kind === 'local' || target.kind === 'markdown'
  if (!local || failed) {
    const why =
      target.kind === 'web'
        ? 'Pictures from the web are not loaded'
        : "Picture not shown: sesh shows only pictures from this file's folder or the sesh's folder"
    return (
      <span className={styles.missingPicture} title={`${why}. ${source}`}>
        <ImageOff size={14} aria-hidden />
        {alt || 'Picture'}
      </span>
    )
  }
  return <img src={markdownImageUrl(tabId, decodeOrKeep(source), stamp)} alt={alt} onError={() => setFailedAt(stamp)} />
}

/** The text inside a heading, to make its anchor. */
function textOf(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child)
      if (isValidElement<{ children?: ReactNode }>(child)) return textOf(child.props.children)
      return ''
    })
    .join('')
}
