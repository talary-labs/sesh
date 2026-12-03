import { writeFileSync } from 'node:fs'
import type { TrayItem } from '../protocol'
import type { TrayEntry, TrayLook } from './tray-model'

/** Where the tray is shown. */
export interface TrayView {
  show(look: TrayLook): void
  hide(): void
}

/** A menu item the user chose, with its sesh when it has one. */
export type TrayChoice = (item: TrayItem, seshId?: string) => void

/** Draws an orange dot into the bottom right corner of a BGRA bitmap, for a tray icon that has something to show. */
export function withDot(bitmap: Buffer, width: number, height: number): Buffer {
  const dotted = Buffer.from(bitmap)
  const radius = Math.max(2, Math.round(width / 5))
  const cx = width - radius - 0.5
  const cy = height - radius - 0.5
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) continue
      const at = (y * width + x) * 4
      // Blue, green, red, alpha.
      dotted[at] = 0x1a
      dotted[at + 1] = 0x8c
      dotted[at + 2] = 0xff
      dotted[at + 3] = 0xff
    }
  }
  return dotted
}

/** The tray kept in a file instead of shown, for the end-to-end tests (`SESH_FAKE_TRAY=1`). */
export class FakeTrayView implements TrayView {
  constructor(private readonly file: string) {}

  show(look: TrayLook): void {
    writeFileSync(this.file, JSON.stringify({ shown: true, ...look }))
  }

  hide(): void {
    writeFileSync(this.file, JSON.stringify({ shown: false }))
  }
}

/** The menu items of the entries, flattened with their submenus, for finding one by what it does. */
export function menuItems(entries: TrayEntry[]): Extract<TrayEntry, { kind: 'item' }>[] {
  return entries.flatMap((entry) =>
    entry.kind === 'item' ? [entry] : entry.kind === 'submenu' ? menuItems(entry.entries) : [],
  )
}
