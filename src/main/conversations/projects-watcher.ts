import { EventEmitter } from 'node:events'
import type { FSWatcher } from 'node:fs'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { watchPath } from '../persistence/watch'
import type { ConversationIndex } from './conversation-index'

/** The agent appends to a transcript many times a second while it works; a file is read once things pause. */
const DEBOUNCE_MS = 300
/** A full check catches what watching missed, such as changes on network drives. */
const FULL_SCAN_MS = 60_000
/** How often to look for a projects folder that did not exist yet, and when a full check is due. */
const TICK_MS = 5000

export interface ProjectsWatcherTiming {
  fullScanMs: number
  tickMs: number
}

/**
 * Keeps the conversation index up to date. Not recursive: the agent's folder per conversation (subagents, tool results)
 * holds nothing the list needs. Emits 'scanned' after each full scan that read every folder.
 */
export class ProjectsWatcher extends EventEmitter<{ scanned: [] }> {
  private projectsWatcher?: FSWatcher
  private readonly folderWatchers = new Map<string, FSWatcher>()
  private readonly debounce = new Map<string, NodeJS.Timeout>()
  private ticker?: NodeJS.Timeout
  private fullScan?: Promise<void>
  private lastFullScan = 0
  private stopped = false

  constructor(
    private readonly index: Pick<ConversationIndex, 'scanAll' | 'scanFolder' | 'scanFile'>,
    private readonly projectsDir: string,
    private readonly timing: ProjectsWatcherTiming = { fullScanMs: FULL_SCAN_MS, tickMs: TICK_MS },
  ) {
    super()
  }

  /** Starts watching and runs the first full scan. */
  start(): Promise<void> {
    this.ticker = setInterval(() => this.tick(), this.timing.tickMs)
    return this.runFullScan()
  }

  stop(): void {
    this.stopped = true
    clearInterval(this.ticker)
    for (const timer of this.debounce.values()) clearTimeout(timer)
    this.debounce.clear()
    this.projectsWatcher?.close()
    this.projectsWatcher = undefined
    for (const watcher of this.folderWatchers.values()) watcher.close()
    this.folderWatchers.clear()
  }

  /** A full scan when one is due, or straight away once a missing projects folder appears. */
  private tick(): void {
    const due = Date.now() - this.lastFullScan >= this.timing.fullScanMs
    if (due || !this.projectsWatcher) void this.runFullScan()
  }

  /** Runs a full scan, unless one is running already. */
  private runFullScan(): Promise<void> {
    this.fullScan ??= (async () => {
      try {
        await this.watchFolders()
        if (await this.index.scanAll()) this.emit('scanned')
      } catch (error) {
        console.warn('Could not check the conversations:', error)
      } finally {
        this.lastFullScan = Date.now()
        this.fullScan = undefined
      }
    })()
    return this.fullScan
  }

  /** Watches the projects folder, once it exists, and every project folder in it. Returns those newly watched. */
  private async watchFolders(): Promise<string[]> {
    const folders = new Set(await projectFolders(this.projectsDir))
    if (this.stopped) return []
    this.projectsWatcher ??= watchPath(
      this.projectsDir,
      () => void this.onProjectsChange(),
      () => (this.projectsWatcher = undefined),
    )
    for (const [folder, watcher] of this.folderWatchers) {
      if (folders.has(folder)) continue
      watcher.close()
      this.folderWatchers.delete(folder)
    }
    const added: string[] = []
    for (const folder of folders) {
      if (this.folderWatchers.has(folder)) continue
      const watcher = watchPath(
        folder,
        (name) => this.onFolderChange(folder, name),
        () => this.folderWatchers.delete(folder),
      )
      if (watcher) {
        this.folderWatchers.set(folder, watcher)
        added.push(folder)
      }
    }
    return added
  }

  /** A project folder was added or removed: watch the new ones and read what is in them. */
  private async onProjectsChange(): Promise<void> {
    for (const folder of await this.watchFolders()) this.later(folder, () => this.index.scanFolder(folder))
  }

  private onFolderChange(folder: string, name: string | null): void {
    if (name?.endsWith('.jsonl')) {
      const file = path.join(folder, name)
      this.later(file, () => this.index.scanFile(file))
    } else {
      this.later(folder, () => this.index.scanFolder(folder))
    }
  }

  /** Runs `check` once changes to `key` pause. */
  private later(key: string, check: () => Promise<void>): void {
    clearTimeout(this.debounce.get(key))
    this.debounce.set(
      key,
      setTimeout(() => {
        this.debounce.delete(key)
        check().catch((error: unknown) => console.warn(`Could not check ${key}:`, error))
      }, DEBOUNCE_MS),
    )
  }
}

async function projectFolders(projectsDir: string): Promise<string[]> {
  try {
    const entries = await readdir(projectsDir, { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(projectsDir, entry.name))
  } catch {
    return []
  }
}
