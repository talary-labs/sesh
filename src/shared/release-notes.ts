/** What an entry is, in the words the indexes and the dialog use, in the order a release's kinds are told apart. */
export const NOTE_TYPES = ['Feature', 'Improvement', 'Fix'] as const
export type NoteType = (typeof NOTE_TYPES)[number]

/** The type an index names, or undefined when it names none of them. */
export function noteType(value: unknown): NoteType | undefined {
  return NOTE_TYPES.find((type) => type === value)
}

/** One entry of a release: a page of the release notes. */
export interface NoteEntry {
  /** The release it shipped in, such as "1.0.30". */
  version: string
  type: NoteType
  title: string
  /** The page's file name in the release's folder, such as "split-view.md". */
  file: string
  /** One line saying what the feature is. */
  summary: string
  /** Set when the feature changed or removed something: how the index says it, such as "changed". */
  changed?: string
}

/** The features of one release, in the order the index lists them. */
export interface NoteRelease {
  version: string
  features: NoteEntry[]
}

/** What the What's new dialog starts from. */
export type WhatsNew =
  /** `fromCopy` is set when the list could not be loaded now and is the copy sesh kept. */
  | { state: 'shown'; releases: NoteRelease[]; seen: string[]; fromCopy: boolean }
  /** No connection and no copy yet. */
  | { state: 'unavailable' }

/** Where the notes are for people, said when sesh cannot load them. */
export const NOTES_WEB_PAGE = 'https://github.com/talary-labs/sesh/tree/main/docs/release-notes'

/** Where sesh loads the notes from: the files of the public repo, as they are on its main branch. */
export const NOTES_RAW_BASE = 'https://raw.githubusercontent.com/talary-labs/sesh/main/docs/release-notes/'

/** The scheme the dialog loads a note's pictures through, so the main process decides what it shows. */
export const NOTES_IMAGE_SCHEME = 'sesh-notes'

/** The index file beside the notes, in the form programs read. */
export const NOTES_INDEX_FILE = 'index.json'

const VERSION = String.raw`\d{1,4}\.\d{1,4}\.\d{1,6}`
const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*'
const SAFE_PATH = new RegExp(`^(?:index\\.json|${VERSION}/${NAME}\\.md|${VERSION}/images/${NAME}/${NAME}\\.png)$`)
const PICTURE_SOURCE = new RegExp(`^images/${NAME}/${NAME}\\.png$`)

/** Names Windows keeps for devices, which must never become a file of sesh's copy, with or without an extension. */
const DEVICE_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

/**
 * Whether a path names a file sesh may load from the notes: the index, a page, or a picture of a page. No part of it
 * is a device name of Windows.
 */
export function isNotesPath(relative: string): boolean {
  if (relative.length > 200 || !SAFE_PATH.test(relative)) return false
  return !relative.split('/').some((part) => DEVICE_NAME.test(part.replace(/\.[a-z]+$/i, '')))
}

/** The address of a notes file, or undefined for a path sesh does not load. */
export function notesUrl(relative: string): string | undefined {
  return isNotesPath(relative) ? `${NOTES_RAW_BASE}${relative}` : undefined
}

/** The path of a feature's page. */
export function notePath(version: string, file: string): string {
  return `${version}/${file}`
}

/** The path of a picture a page names, or undefined when the page names anything but one of its own pictures. */
export function picturePath(version: string, source: string): string | undefined {
  if (!PICTURE_SOURCE.test(source)) return undefined
  const relative = `${version}/${source}`
  return isNotesPath(relative) ? relative : undefined
}

/** The address the dialog loads a page's picture from. */
export function notePictureUrl(version: string, source: string): string {
  const query = new URLSearchParams({ v: version, src: source })
  return `${NOTES_IMAGE_SCHEME}://picture/?${query.toString()}`
}

/** What marks a feature as seen: its release and its page. */
export function noteKey(entry: Pick<NoteEntry, 'version' | 'file'>): string {
  return notePath(entry.version, entry.file)
}

/** A version's three numbers, or undefined when it is not three numbers with dots. */
export function versionNumbers(version: string): [number, number, number] | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim())
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined
}

/** Negative when `a` is the older version, positive when the newer, 0 when the same. */
export function compareVersions(a: string, b: string): number {
  const left = versionNumbers(a) ?? NO_VERSION
  const right = versionNumbers(b) ?? NO_VERSION
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

const NO_VERSION: [number, number, number] = [0, 0, 0]

/**
 * Whether a release's notes are for the installed sesh: the release is not newer than it. A build with no release
 * number of its own (its third number is 0, as when built from the code) has everything of its first two numbers.
 */
export function shipsIn(release: string, installed: string): boolean {
  const [have, note] = [versionNumbers(installed), versionNumbers(release)]
  if (!have || !note) return false
  if (have[2] === 0) return note[0] < have[0] || (note[0] === have[0] && note[1] <= have[1])
  return compareVersions(release, installed) <= 0
}

/** The releases the installed sesh has, newest first, without any it does not have yet. */
export function releasesFor(releases: readonly NoteRelease[], installed: string): NoteRelease[] {
  return releases
    .filter(({ version, features }) => features.length > 0 && shipsIn(version, installed))
    .sort((a, b) => compareVersions(b.version, a.version))
}

/** Every feature of the releases, in the order the dialog goes through them: newest release first. */
export function allEntries(releases: readonly NoteRelease[]): NoteEntry[] {
  return releases.flatMap(({ features }) => features)
}

/** The feature the dialog opens on: the newest one not seen yet, or the newest one when all were seen. */
export function firstToShow(releases: readonly NoteRelease[], seen: readonly string[]): NoteEntry | undefined {
  const entries = allEntries(releases)
  return entries.find((entry) => !seen.includes(noteKey(entry))) ?? entries[0]
}

const MAX_RELEASES = 2000
const MAX_FEATURES = 50
const MAX_TEXT = 300

function shortText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_TEXT ? value.trim() : undefined
}

/**
 * The releases an index file lists, or undefined when it is not an index. Entries that are not what an index holds
 * (a version that is no version, a file that is no page of the notes, a type that is none of the types) are left out.
 */
export function parseNotesIndex(value: unknown): NoteRelease[] | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { releases } = value as { releases?: unknown }
  if (!Array.isArray(releases)) return undefined
  // A release or a page listed twice is taken once: the dialog goes through its entries by their keys.
  const versions = new Set<string>()
  const pages = new Set<string>()
  return releases.slice(0, MAX_RELEASES).flatMap((release): NoteRelease[] => {
    if (typeof release !== 'object' || release === null) return []
    const { version, features } = release as { version?: unknown; features?: unknown }
    if (typeof version !== 'string' || !versionNumbers(version) || !Array.isArray(features)) return []
    if (versions.has(version)) return []
    versions.add(version)
    const entries = features.slice(0, MAX_FEATURES).flatMap((feature): NoteEntry[] => {
      if (typeof feature !== 'object' || feature === null) return []
      const { title, file, summary, changed } = feature as Record<string, unknown>
      const [name, line, mark] = [shortText(title), shortText(summary), shortText(changed)]
      const type = noteType((feature as Record<string, unknown>).type)
      if (!type || !name || !line || typeof file !== 'string' || !isNotesPath(notePath(version, file))) return []
      if (!file.endsWith('.md') || pages.has(notePath(version, file))) return []
      pages.add(notePath(version, file))
      return [{ version, type, title: name, file, summary: line, ...(mark ? { changed: mark } : {}) }]
    })
    return entries.length > 0 ? [{ version, features: entries }] : []
  })
}

/**
 * The releases the index page for people (README.md) lists, read from its headings and list items, so a test can hold
 * it against the index file. An item starts with its type in bold, such as `- **Fix:** [Title](1.0.37/page.md): ...`.
 */
export function parseNotesReadme(text: string): NoteRelease[] {
  const releases: NoteRelease[] = []
  // A list item can run over several lines.
  const joined = text.replace(/\r/g, '').replace(/\n {2,}(?=\S)/g, ' ')
  for (const line of joined.split('\n')) {
    const heading = /^## (\d+\.\d+\.\d+)\s*$/.exec(line)
    if (heading?.[1]) {
      releases.push({ version: heading[1], features: [] })
      continue
    }
    const item = /^- \*\*([A-Za-z]+):\*\* \[([^\]]+)\]\(([^)]+)\)(?: \(([^)]+)\))?: (.+)$/.exec(line)
    const release = releases.at(-1)
    if (!item || !release) continue
    const [, named, title = '', link = '', changed, summary = ''] = item
    const type = noteType(named)
    if (!type) continue
    const file = link.startsWith(`${release.version}/`) ? link.slice(release.version.length + 1) : link
    release.features.push({
      version: release.version,
      type,
      title,
      file,
      summary: summary.trim(),
      ...(changed ? { changed } : {}),
    })
  }
  return releases
}
