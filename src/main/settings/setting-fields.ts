import { BROWSER_IDS, isBrowserId } from '../../shared/browsers'
import {
  DEFAULT_SETTINGS,
  clampFontSize,
  isAgentOpenChoice,
  isCloseChoice,
  isWaitLimit,
  type Settings,
} from '../../shared/settings'

/** How one setting is checked and cleaned, wherever it comes from: the saved file or the renderer. */
interface SettingField<T> {
  /** Whether a value has the setting's type. */
  is: (value: unknown) => value is T
  /** What the renderer is told the setting must be when it sends something else. */
  expected: string
  /** The longest text the renderer may send. */
  maxLength?: number
  /** Brings a value of the right type into range. */
  clean?: (value: T) => T
}

/** Longest accepted texts, well above anything real, so a broken renderer cannot send huge strings. */
const MAX_FONT_FAMILY_LENGTH = 1000
const MAX_PATH_LENGTH = 4096

const isString = (value: unknown): value is string => typeof value === 'string'
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const onOff: SettingField<boolean> = { is: isBoolean, expected: 'true or false' }
const agentOpenChoice = { is: isAgentOpenChoice, expected: 'always, ask or never' }
const trimmedPath: SettingField<string> = {
  is: isString,
  expected: 'a string',
  maxLength: MAX_PATH_LENGTH,
  clean: (value) => value.trim(),
}

/** Every setting, described once. */
export const SETTING_FIELDS: { [K in keyof Settings]: SettingField<Settings[K]> } = {
  fontFamily: {
    is: isString,
    expected: 'a string',
    maxLength: MAX_FONT_FAMILY_LENGTH,
    clean: (value) => value.trim() || DEFAULT_SETTINGS.fontFamily,
  },
  fontSize: { is: isNumber, expected: 'a number', clean: clampFontSize },
  agentPath: trimmedPath,
  stepBackOtherWebWindows: onOff,
  defaultShell: trimmedPath,
  restoreOnStart: onOff,
  agentPages: agentOpenChoice,
  agentMarkdown: agentOpenChoice,
  agentThisPage: agentOpenChoice,
  webBrowser: { is: isBrowserId, expected: `one of ${BROWSER_IDS.join(', ')}` },
  suggestBookmarks: onOff,
  pagesFromHistory: onOff,
  agentSeesHistory: onOff,
  groupActiveByFolder: onOff,
  groupConversationsByFolder: onOff,
  notificationsThisSeshOnly: onOff,
  keepAwake: onOff,
  longestWait: { is: isWaitLimit, expected: '30m, 1h, 2h, 4h, 8h or 12h' },
  whenClosingWithSeshes: { is: isCloseChoice, expected: 'ask, keep or stop' },
}

export function isSettingName(name: string): name is keyof Settings {
  return Object.hasOwn(SETTING_FIELDS, name)
}

/** Settings from `values`: what is missing or of the wrong type comes from the defaults, all brought into range. */
export function cleanSettings(values: Partial<Record<keyof Settings, unknown>>): Settings {
  const settings: Partial<Record<keyof Settings, unknown>> = {}
  for (const name of Object.keys(SETTING_FIELDS) as (keyof Settings)[]) settings[name] = cleanField(name, values[name])
  return settings as Settings
}

function cleanField<K extends keyof Settings>(name: K, value: unknown): Settings[K] {
  const field = SETTING_FIELDS[name] as SettingField<Settings[K]>
  if (!field.is(value)) return DEFAULT_SETTINGS[name]
  return field.clean ? field.clean(value) : value
}
