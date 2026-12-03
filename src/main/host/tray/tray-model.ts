import path from 'node:path'
import { ACTIVITY_MARKS } from '../../../shared/activity-marks'
import { formatBytes, isLarge } from '../../../shared/memory'
import type { HostSesh, TrayItem } from '../protocol'

/** A running sesh as the tray shows it. */
export interface TraySesh extends HostSesh {
  /** The memory of its conversation and terminals, once measured. */
  bytes?: number
}

export interface TrayState {
  seshes: TraySesh[]
  updateWaiting: boolean
  platform: NodeJS.Platform
}

export type TrayEntry =
  | { kind: 'header'; label: string }
  | { kind: 'separator' }
  | { kind: 'item'; item: TrayItem; label: string; seshId?: string }
  | { kind: 'submenu'; label: string; seshId: string; entries: TrayEntry[] }

/** What the tray shows: its tooltip, whether its icon has a dot, and its menu. */
export interface TrayLook {
  tooltip: string
  dot: boolean
  entries: TrayEntry[]
}

/** The tray's look for the running seshes. On Linux any click opens the menu, so "Open sesh" comes first there. */
export function trayModel({ seshes, updateWaiting, platform }: TrayState): TrayLook {
  const total = seshes.reduce((sum, { bytes }) => sum + (bytes ?? 0), 0)
  const count = seshes.length === 1 ? '1 sesh running' : `${seshes.length === 0 ? 'No' : seshes.length} seshes running`
  const summary = seshes.length > 0 && total > 0 ? `${count} · ${formatBytes(total)}` : count
  const open: TrayEntry = { kind: 'item', item: 'open', label: 'Open sesh' }
  const entries: TrayEntry[] = []
  if (platform === 'linux') entries.push(open, { kind: 'separator' })
  entries.push({ kind: 'header', label: `sesh: ${summary}` })
  for (const sesh of seshes) entries.push(seshEntry(sesh))
  entries.push({ kind: 'separator' })
  if (updateWaiting) {
    entries.push({ kind: 'item', item: 'restart-host', label: 'Restart sesh host (an update is waiting)' })
  }
  if (platform !== 'linux') entries.push(open)
  if (seshes.length > 0) entries.push({ kind: 'item', item: 'stop-all', label: 'Stop all seshes' })
  entries.push({ kind: 'item', item: 'quit', label: 'Quit sesh (stop all seshes)' })
  return {
    tooltip: `sesh: ${summary}`,
    dot: seshes.some(({ activity }) => activity === 'question' || activity === 'done'),
    entries,
  }
}

/** A sesh's memory, marked when large. */
export function memoryText(bytes: number): string {
  return isLarge(bytes) ? `${formatBytes(bytes)} (large)` : formatBytes(bytes)
}

function seshEntry(sesh: TraySesh): TrayEntry {
  const marked = sesh.activity === 'idle' ? undefined : ACTIVITY_MARKS[sesh.activity]
  const parts = [
    `${marked?.mark ?? ' '} ${sesh.title || path.basename(sesh.folder) || sesh.folder}`,
    path.basename(sesh.folder) || sesh.folder,
    marked?.word,
    sesh.bytes === undefined ? undefined : memoryText(sesh.bytes),
  ]
  return {
    kind: 'submenu',
    label: parts.filter(Boolean).join(' · '),
    seshId: sesh.id,
    entries: [
      { kind: 'item', item: 'open-sesh', label: 'Open', seshId: sesh.id },
      { kind: 'item', item: 'stop-sesh', label: 'Stop this sesh', seshId: sesh.id },
    ],
  }
}
