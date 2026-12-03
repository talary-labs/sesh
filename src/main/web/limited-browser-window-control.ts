import type { BrowserWindowControl } from './browser-window-control'

/** For systems that do not let sesh see or move other apps' windows: nothing is found and nothing is changed. */
export const limitedBrowserWindowControl: BrowserWindowControl = {
  canControl: false,
  list: () => [],
  isOpen: () => false,
  title: () => '',
  stepBack: () => undefined,
  raise: () => undefined,
  closePage: () => Promise.resolve('left-open'),
  activate: () => undefined,
  placement: () => undefined,
  setPlacement: () => undefined,
  frame: () => undefined,
  watch: () => () => undefined,
  attachTag: () => undefined,
  placeTag: () => undefined,
  stop: () => undefined,
}
