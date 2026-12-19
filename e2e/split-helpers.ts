import type { Locator, Page } from '@playwright/test'
import type { JoinPlace } from '../src/shared/splits'
import { expect, folder, test, type SeshApp, type TestDirs } from './harness'

/** A window that shows seshes: sesh's main window, or the page of a split's floating window. */
type SeshPage = SeshApp | Page

function pageOf(target: SeshPage): Page {
  return 'page' in target ? target.page : target
}

/** The area that shows the shown sesh or the panes of the shown split. */
export function area(target: SeshPage) {
  return pageOf(target).locator('[data-split-layout]')
}

/** A sesh's pane of the shown split. */
export function pane(target: SeshPage, seshId: string) {
  return pageOf(target).locator(`section[data-pane][data-sesh-id="${seshId}"]`)
}

export function paneHeader(target: SeshPage, seshId: string) {
  return pageOf(target).locator(`[data-pane-header="${seshId}"]`)
}

/** A place to drop on the shown sesh or split, by its key, shown while a sesh is dragged. */
export function zone(target: SeshPage, key: string) {
  return pageOf(target).locator(`[data-zone="${key}"]`)
}

/** The groups of splits in the Active section. */
export function groups(sesh: SeshApp) {
  return sesh.activeSection().locator('[data-split-group]')
}

/** The group in the Active section that holds a sesh. */
export function groupOf(sesh: SeshApp, seshId: string) {
  return sesh.activeSection().locator(`[data-split-group]:has([data-sesh-id="${seshId}"])`)
}

/** The button that shows the layout of the shown split, in the bar at the top of the window. */
export function layoutSwitch(target: SeshPage) {
  return pageOf(target).locator('[data-split-layout-switch]')
}

/** Starts one sesh per name, each in a folder of that name, and resolves to their ids in that order. */
export async function startSeshes(sesh: SeshApp, dirs: TestDirs, ...names: string[]): Promise<string[]> {
  const ids: string[] = []
  for (const name of names) ids.push(await sesh.startSesh(folder(dirs, name)))
  return ids
}

/** Puts a sesh beside another without dragging, as set-up. */
export async function join(sesh: SeshApp, seshId: string, target: string, place: JoinPlace = 'after'): Promise<void> {
  await sesh.page.evaluate(([id, to, where]) => window.sesh.splits.join(id, to, where), [
    seshId,
    target,
    place,
  ] as const)
}

/** One split of these seshes, in columns, in this order. Resolves to the split's id. */
export async function splitOf(sesh: SeshApp, ...ids: string[]): Promise<string> {
  for (let index = 1; index < ids.length; index++) await join(sesh, ids[index] ?? '', ids[index - 1] ?? '')
  await expect(groupOf(sesh, ids[0] ?? '').getByRole('tab')).toHaveCount(ids.length)
  const splits = await sesh.page.evaluate(() => window.sesh.splits.list())
  return splits.find(({ seshIds }) => seshIds.includes(ids[0] ?? ''))?.id ?? ''
}

/** The seshes of the shown split in reading order: left to right, the top row first. */
export async function paneIds(target: SeshPage): Promise<string[]> {
  const panes = await pageOf(target)
    .locator('section[data-pane]')
    .evaluateAll((sections) =>
      sections.map((section) => {
        const { top, left } = section.getBoundingClientRect()
        return { id: section.getAttribute('data-sesh-id') ?? '', top: Math.round(top), left: Math.round(left) }
      }),
    )
  return panes.sort((a, b) => a.top - b.top || a.left - b.left).map(({ id }) => id)
}

export async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox()
  if (!found) throw new Error('nothing drawn to measure')
  return found
}

interface PointerSeen {
  type: string
  x: number
  y: number
}

/** Starts keeping where the page sees the pointer, so a drag that did not start can say what moved it. */
async function watchPointer(page: Page): Promise<void> {
  await page.evaluate(() => {
    const kept = window as unknown as { pointerSeen?: PointerSeen[]; pointerWatched?: boolean }
    kept.pointerSeen = []
    if (kept.pointerWatched) return
    kept.pointerWatched = true
    for (const type of ['mousemove', 'dragstart', 'dragover', 'dragend', 'mouseleave'] as const) {
      const keep = (event: MouseEvent): void =>
        void kept.pointerSeen?.push({ type, x: event.clientX, y: event.clientY })
      window.addEventListener(type, keep, true)
    }
  })
}

/**
 * Why a drag from `start` did not begin, as far as the pointer tells: the test moves it 12 pixels down and right, so
 * a move seen anywhere else came from outside the test, as when the screen's own pointer rests on the test's window.
 */
async function pointerReport(page: Page, start: { x: number; y: number }): Promise<string> {
  const seen = await page.evaluate(() => (window as unknown as { pointerSeen?: PointerSeen[] }).pointerSeen ?? [])
  const fromOutside = seen.filter(({ type, x, y }) => {
    const [right, down] = [x - start.x, y - start.y]
    return type === 'mousemove' && (right < -2 || right > 14 || down < -2 || down > 14 || Math.abs(right - down) > 3)
  })
  const told = seen.map(({ type, x, y }) => `${type} ${Math.round(x)},${Math.round(y)}`).join('; ')
  return fromOutside.length > 0
    ? `The drag did not start: the pointer was moved from outside the test. The page saw: ${told}`
    : `The drag did not start. The page saw: ${told || 'no pointer move'}`
}

/**
 * Drags `source` and drops it on `target`, which may show only once the drag has started: on its middle, or at `at`,
 * a share of its width and height from its top left.
 */
export async function dragOnto(
  sesh: SeshApp,
  source: Locator,
  target: Locator,
  drop = true,
  at = { x: 0.5, y: 0.5 },
): Promise<void> {
  const from = await box(source)
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  await sesh.page.mouse.move(start.x, start.y)
  await watchPointer(sesh.page)
  await sesh.page.mouse.down()
  // The first moves start the drag.
  await sesh.page.mouse.move(start.x + 12, start.y + 12, { steps: 4 })
  await expect(target)
    .toBeVisible()
    .catch(async (error: unknown) => {
      throw new Error(`${await pointerReport(sesh.page, start)}\n${String(error)}`)
    })
  const to = await box(target)
  const end = { x: to.x + to.width * at.x, y: to.y + to.height * at.y }
  await sesh.page.mouse.move(end.x, end.y, { steps: 6 })
  // One more move once the pointer is there, as a drag over a place that was just drawn can miss its first moves.
  await sesh.page.mouse.move(end.x + 3, end.y + 3, { steps: 2 })
  if (drop) await sesh.page.mouse.up()
}

/**
 * Waits until the screen of a sesh's terminal is as wide as its pane, as it is a moment after the layout changes.
 * `target` is the window that shows the panes.
 */
export async function fitted(sesh: SeshApp, seshIds: string[], target: SeshPage = sesh): Promise<void> {
  for (const seshId of seshIds) {
    await expect
      .poll(async () => {
        const { cols } = await sesh.page.evaluate((id) => window.sesh.terminal.snapshot(id), seshId)
        const terminal = pageOf(target).locator(`[role="tabpanel"][data-tab-id="${seshId}"] [data-testid="terminal"]`)
        const { width } = await box(terminal)
        // A character of the terminal is between 6 and 12 pixels wide.
        return cols * 6 < width && cols * 12 > width
      })
      .toBe(true)
  }
  // A terminal shows its scrollbar for a moment after its size changed, then fades it out.
  await expect
    .poll(() =>
      pageOf(target)
        .locator('.xterm .xterm-scrollable-element > .scrollbar')
        .evaluateAll((bars) => bars.every((bar) => getComputedStyle(bar).opacity === '0')),
    )
    .toBe(true)
}

/** Saves a picture of a window with the test's results. */
export async function screenshot(target: SeshPage, name: string): Promise<void> {
  await pageOf(target).screenshot({ path: test.info().outputPath(`${name}.png`) })
}
