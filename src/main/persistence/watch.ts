import { watch, type FSWatcher } from 'node:fs'
import path from 'node:path'

/**
 * Watches a file, or a folder's direct contents, passing the name of what changed when the system gives it. Returns
 * undefined when it cannot be watched, for example while it does not exist. `onStopped` runs when watching stops later.
 */
export function watchPath(
  target: string,
  onChange: (name: string | null) => void,
  onStopped?: () => void,
): FSWatcher | undefined {
  try {
    // Windows puts part of the folder path in front of the name when the folder is given by its short (8.3) name.
    const watcher = watch(target, (_event, name) => onChange(name === null ? null : path.basename(name)))
    watcher.on('error', () => {
      watcher.close()
      onStopped?.()
    })
    return watcher
  } catch {
    return undefined
  }
}

export interface WatchTiming {
  /** How long changes must pause before the listener is called. */
  debounceMs: number
  /** How often the listener is called anyway, for a change watching missed. */
  pollMs: number
}

/**
 * Calls a listener, while started, when a file or folder may have changed. Watching starts once the target exists, and
 * again after it stopped (the target was removed).
 */
export class WatchWithFallback {
  private watcher?: FSWatcher
  private ticker?: NodeJS.Timeout
  private debounce?: NodeJS.Timeout
  private listener?: () => void

  constructor(
    private readonly target: string,
    private readonly timing: WatchTiming,
  ) {}

  get watching(): boolean {
    return this.listener !== undefined
  }

  /** Starts watching, unless it watches already. */
  start(listener: () => void): void {
    if (this.listener) return
    this.listener = listener
    this.watch()
    this.ticker = setInterval(() => {
      this.watch()
      this.listener?.()
    }, this.timing.pollMs)
  }

  stop(): void {
    this.listener = undefined
    clearInterval(this.ticker)
    clearTimeout(this.debounce)
    this.ticker = undefined
    this.debounce = undefined
    this.watcher?.close()
    this.watcher = undefined
  }

  private watch(): void {
    if (this.watcher) return
    const watcher = watchPath(
      this.target,
      () => this.later(),
      () => {
        if (this.watcher === watcher) this.watcher = undefined
      },
    )
    this.watcher = watcher
  }

  private later(): void {
    clearTimeout(this.debounce)
    this.debounce = setTimeout(() => {
      this.debounce = undefined
      this.listener?.()
    }, this.timing.debounceMs)
  }
}
