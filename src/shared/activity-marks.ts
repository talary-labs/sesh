/**
 * What a sesh's agent can be seen doing, wherever it is shown without the app's icons, such as the tray menu.
 * `background` means the agent is free while helpers or commands it started still run.
 */
export type MarkedActivity = 'working' | 'question' | 'done' | 'background'

/** A text mark and a word for each activity, for menus that show no pictures. */
export const ACTIVITY_MARKS: Record<MarkedActivity, { mark: string; word: string }> = {
  working: { mark: '●', word: 'working' },
  question: { mark: '?', word: 'waiting for you' },
  done: { mark: '✓', word: 'turn finished' },
  background: { mark: '◌', word: 'helpers at work' },
}
