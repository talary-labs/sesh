import { createRequire } from 'node:module'
import type * as Koffi from 'koffi'
import { statSync, writeFileSync } from 'node:fs'
import { WAIT_LIMITS, waitLimitMs } from '../../shared/settings'
import type { HostSesh, SeshActivity } from './protocol'

/** What a sesh shows while it works: Claude on a turn, or its helpers and background commands. */
const WORK: ReadonlySet<SeshActivity> = new Set(['working', 'background'])

/** How long a working sesh keeps the PC awake with no sign of life, in case its end was never reported. */
export const QUIET_LIMIT_MS = 10 * 60 * 1000

/** The longest any wait may last; a wait ending further off follows a clock set back, and is not trusted. */
const LONGEST_WAIT_MS = Math.max(...WAIT_LIMITS.map(waitLimitMs))

/** How often the time since each sesh's last sign of life is checked. */
const CHECK_MS = 30 * 1000

/**
 * Whether any sesh chosen to keep the PC awake works now, or waits for what its agent declared; `alive` says whether a
 * sesh showed life lately, which a wait, quiet by nature, does not need.
 */
export function wantsAwake(
  seshes: HostSesh[],
  alive: (sesh: HostSesh) => boolean = () => true,
  now = Date.now(),
): boolean {
  return seshes.some(
    (sesh) =>
      sesh.keepAwake === true &&
      ((WORK.has(sesh.activity) && alive(sesh)) ||
        (sesh.waitUntil !== undefined && sesh.waitUntil > now && sesh.waitUntil - now <= LONGEST_WAIT_MS)),
  )
}

/** Holds off sleep, in the way `blockerKind` chose. */
export interface SleepBlocker {
  hold(): void
  release(): void
}

/** The seshes, as far as keeping awake needs them. */
export interface AwakeSeshes {
  list(): HostSesh[]
  on(event: 'changed', listener: () => void): unknown
}

/**
 * Holds off sleep while a chosen sesh works or waits, following every change of the seshes and checking the time.
 * A working sesh with no sign of life for `QUIET_LIMIT_MS` (no change of what it does, no hook event, no terminal
 * output) stops counting until it shows one, so a turn whose end was never reported cannot keep the PC awake for ever.
 */
export class KeepAwake {
  private holding = false
  /** When each sesh's activity last changed, by sesh id, with the activity then. */
  private readonly changed = new Map<string, { activity: SeshActivity; at: number }>()
  private readonly timer: NodeJS.Timeout

  /** `lastSignOf` gives when a sesh last wrote a hook event or terminal output, if known. */
  constructor(
    private readonly seshes: AwakeSeshes,
    private readonly blocker: SleepBlocker,
    private readonly lastSignOf: (sesh: HostSesh) => number | undefined = () => undefined,
  ) {
    seshes.on('changed', () => this.update())
    this.timer = setInterval(() => this.update(), CHECK_MS)
    this.timer.unref()
    this.update()
  }

  get awake(): boolean {
    return this.holding
  }

  /** Lets the PC sleep again and stops checking, as when the host stops. */
  stop(): void {
    clearInterval(this.timer)
    if (this.holding) this.blocker.release()
    this.holding = false
  }

  private update(): void {
    const now = Date.now()
    const seshes = this.seshes.list()
    for (const { id, activity } of seshes) {
      if (this.changed.get(id)?.activity !== activity) this.changed.set(id, { activity, at: now })
    }
    for (const id of this.changed.keys()) if (!seshes.some((sesh) => sesh.id === id)) this.changed.delete(id)
    const alive = (sesh: HostSesh): boolean => {
      const last = Math.max(this.changed.get(sesh.id)?.at ?? now, this.lastSignOf(sesh) ?? 0)
      return now - last < QUIET_LIMIT_MS
    }
    const wanted = wantsAwake(seshes, alive, now)
    if (wanted === this.holding) return
    this.holding = wanted
    if (wanted) this.blocker.hold()
    else this.blocker.release()
  }
}

/** When a sesh last showed life: its events file last written, or its terminals' last output, whichever is later. */
export function lastSignOf(eventsFile: string, lastOutputAt: number | undefined): number | undefined {
  let written: number | undefined
  try {
    written = statSync(eventsFile).mtimeMs
  } catch {
    // Not written yet.
  }
  if (written === undefined) return lastOutputAt
  return Math.max(written, lastOutputAt ?? 0)
}

/** A stand-in for the end-to-end tests: writes whether sleep is held off to a file. */
export class FileSleepBlocker implements SleepBlocker {
  constructor(private readonly file: string) {
    writeFileSync(file, JSON.stringify({ awake: false }))
  }

  hold(): void {
    writeFileSync(this.file, JSON.stringify({ awake: true }))
  }

  release(): void {
    writeFileSync(this.file, JSON.stringify({ awake: false }))
  }
}

/** How sleep is held off: with the screen kept on, or with only the system kept awake. */
export type BlockerKind = 'prevent-display-sleep' | 'prevent-app-suspension'

/**
 * The way to hold off sleep on this PC. With Modern Standby, Windows goes to standby once the screen turns off whatever
 * else is asked, so the screen has to stay on; elsewhere keeping the system awake is enough.
 */
export function blockerKind(platform: NodeJS.Platform, modernStandby: boolean): BlockerKind {
  return platform === 'win32' && modernStandby ? 'prevent-display-sleep' : 'prevent-app-suspension'
}

/** Whether this PC uses Modern Standby (S0 low power idle); true when that cannot be read, as the safer guess. */
export function hasModernStandby(): boolean {
  if (process.platform !== 'win32') return false
  try {
    const koffi = createRequire(__filename)('koffi') as typeof Koffi
    const getPwrCapabilities = koffi
      .load('powrprof.dll')
      .func('bool __stdcall GetPwrCapabilities(_Out_ uint8_t *capabilities)')
    // SYSTEM_POWER_CAPABILITIES is under 100 bytes; its AoAc flag (always on, always connected) is byte 20.
    const capabilities = Buffer.alloc(256)
    if (!(getPwrCapabilities(capabilities) as boolean)) return true
    return capabilities[AOAC_OFFSET] !== 0
  } catch (error) {
    console.warn('Whether this PC uses Modern Standby could not be read:', error)
    return true
  }
}

const AOAC_OFFSET = 20
