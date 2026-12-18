import { join } from 'node:path'
import { isDoNotDisturb } from '../../shared/do-not-disturb'
import { isAgentWait, withoutWait, type Sesh } from '../../shared/sesh'
import type { ReportProblem } from '../app/notices'
import { isRecord, keepCopy, parseVersioned } from '../persistence/json-file'
import { StoreFile } from '../persistence/store-file'

const VERSION = 1

interface SeshFile {
  version: typeof VERSION
  seshes: Sesh[]
}

interface LoadedSeshes {
  seshes: Sesh[]
  /** Records that could not be read and were left out. */
  dropped: number
}

/** Every sesh record, persisted as JSON in the app's user data folder. Later changes migrate by `version`. */
export class SeshStore {
  private readonly file: StoreFile<LoadedSeshes>
  private readonly seshes = new Map<string, Sesh>()

  constructor(userDataDir: string, report: ReportProblem) {
    this.file = new StoreFile(join(userDataDir, 'seshes.json'), 'Your saved seshes', report)
    const loaded = this.file.load(parseSeshFile)
    for (const sesh of loaded?.seshes ?? []) this.seshes.set(sesh.id, sesh)
    if (loaded && loaded.dropped > 0) {
      const copy = keepCopy(this.file.path)
      report(
        `${loaded.dropped} saved sesh${loaded.dropped === 1 ? '' : 'es'} could not be read and ${loaded.dropped === 1 ? 'was' : 'were'} left out.` +
          (copy ? ` A copy of the file as it was is kept at ${copy}.` : ''),
      )
    }
  }

  all(): Sesh[] {
    return [...this.seshes.values()]
  }

  get(id: string): Sesh | undefined {
    return this.seshes.get(id)
  }

  add(sesh: Sesh): void {
    this.seshes.set(sesh.id, sesh)
    this.save()
  }

  update(id: string, change: (sesh: Sesh) => Sesh): Sesh | undefined {
    const sesh = this.seshes.get(id)
    if (!sesh) return undefined
    const updated = change(sesh)
    this.seshes.set(id, updated)
    this.save()
    return updated
  }

  /** Changes every record and saves once. */
  updateAll(change: (sesh: Sesh) => Sesh): void {
    for (const [id, sesh] of this.seshes) this.seshes.set(id, change(sesh))
    this.save()
  }

  private save(): void {
    const file: SeshFile = { version: VERSION, seshes: this.all() }
    this.file.save(file)
  }
}

function parseSeshFile(raw: unknown) {
  return parseVersioned(raw, VERSION, (file): LoadedSeshes | undefined => {
    if (!Array.isArray(file.seshes)) return undefined
    const records: unknown[] = file.seshes
    const seshes = records.filter(isSesh).map(withoutRetiredFields).map(withLiveWait).map(withReadableDoNotDisturb)
    for (const record of records) if (!isSesh(record)) console.warn('Left out an unreadable sesh record:', record)
    return { seshes, dropped: records.length - seshes.length }
  })
}

/** A record without fields earlier versions wrote and sesh no longer uses, so they are not written back. */
function withoutRetiredFields(sesh: Sesh): Sesh {
  const {
    webPanelHidden: _webPanelHidden,
    muted,
    ...rest
  } = sesh as Sesh & { webPanelHidden?: unknown; muted?: unknown }
  // A sesh muted in an earlier version has Do not disturb on until the user turns it off.
  return muted === true && rest.doNotDisturb === undefined ? { ...rest, doNotDisturb: { since: Date.now() } } : rest
}

/** A record without a Do not disturb that cannot be read. */
function withReadableDoNotDisturb(sesh: Sesh): Sesh {
  if (sesh.doNotDisturb === undefined || isDoNotDisturb(sesh.doNotDisturb)) return sesh
  const { doNotDisturb: _doNotDisturb, ...rest } = sesh
  return rest
}

/** A record without a wait that is unreadable or whose time is up. */
function withLiveWait(sesh: Sesh): Sesh {
  if (sesh.wait === undefined || (isAgentWait(sesh.wait) && sesh.wait.until > Date.now())) return sesh
  return withoutWait(sesh)
}

function isSesh(value: unknown): value is Sesh {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.folder === 'string' &&
    (value.title === undefined || typeof value.title === 'string') &&
    (value.titleGiven === undefined || typeof value.titleGiven === 'boolean') &&
    typeof value.conversationId === 'string' &&
    Array.isArray(value.pastConversationIds) &&
    value.pastConversationIds.every((id) => typeof id === 'string') &&
    typeof value.createdAt === 'string' &&
    (value.openedAt === undefined || typeof value.openedAt === 'string') &&
    typeof value.lastActiveAt === 'string' &&
    typeof value.open === 'boolean' &&
    (value.colour === undefined || (Number.isInteger(value.colour) && (value.colour as number) >= 0)) &&
    (value.keepAwake === undefined || typeof value.keepAwake === 'boolean')
  )
}
