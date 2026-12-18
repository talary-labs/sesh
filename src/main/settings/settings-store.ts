import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { DEFAULT_SETTINGS, type Settings, type SettingsPatch } from '../../shared/settings'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'
import { cleanSettings } from './setting-fields'

/** Zooming changes the size many times a second; it is saved once the user stops. */
const ZOOM_SAVE_DELAY_MS = 500

/** The user's settings, persisted as JSON in the app's user data folder. Emits 'changed' with the new settings. */
export class SettingsStore extends EventEmitter<{ changed: [Settings] }> {
  private readonly store: VersionedStore<Settings>
  /** Whether the saved settings had quiet mode on, which is Do not disturb for all seshes now. */
  quietModeWasOn = false

  constructor(userDataDir: string, report: ReportProblem) {
    super()
    this.store = new VersionedStore(
      {
        path: join(userDataDir, 'settings.json'),
        what: 'Your settings',
        version: 1,
        field: 'settings',
        parse: (saved) => {
          if (!isRecord(saved)) return undefined
          this.quietModeWasOn = saved.quietNotifications === true
          return cleanSettings(saved)
        },
        initial: () => ({ ...DEFAULT_SETTINGS }),
      },
      report,
    )
  }

  get(): Settings {
    return { ...this.store.value }
  }

  /** Applies and saves a change. Values out of range are brought into range. */
  update(patch: SettingsPatch): Settings {
    this.apply(patch)
    return this.get()
  }

  /** Makes the text one step bigger (1) or smaller (-1), or resets its size (0). Saved shortly after. */
  zoom(step: 1 | -1 | 0): Settings {
    const fontSize = step === 0 ? DEFAULT_SETTINGS.fontSize : this.store.value.fontSize + step
    this.apply({ fontSize }, ZOOM_SAVE_DELAY_MS)
    return this.get()
  }

  /** Saves a change that is still waiting, for example when sesh quits. */
  flush(): void {
    this.store.flush()
  }

  private apply(patch: SettingsPatch, saveAfterMs?: number): void {
    if (this.store.set(cleanSettings({ ...this.store.value, ...patch }), saveAfterMs)) this.emit('changed', this.get())
  }
}
