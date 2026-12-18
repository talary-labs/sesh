import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { OpenSesh } from '../../../shared/sesh'
import { seshNames } from '../../../shared/sesh-names'
import { rowsOf, type Split } from '../../../shared/splits'
import { useAppStore } from '../store'
import { DropZones } from './DropZones'
import {
  MIN_PANE,
  drawnLayout,
  drawnShares,
  evenedShares,
  movedShares,
  paneRects,
  type Bar,
  type Rect,
} from './pane-rects'
import { setSplitShares } from './split-actions'
import { SplitResizeBar } from './SplitResizeBar'
import styles from './Split.module.css'

/** How a sesh shows in the area: hidden, alone, or with `pane` as a pane of the shown split. */
export interface Placement {
  shown: boolean
  pane?: PanePlace
}

/** A pane of the shown split: where it is, whether it has the keyboard, and its number when it is maximised. */
export interface PanePlace {
  rect: Rect
  hasKeyboard: boolean
  /** Set while this pane fills the split and the others are hidden: which pane it is, counted from 1, of how many. */
  maximised?: { number: number; of: number }
}

interface SplitLayoutProps {
  seshes: OpenSesh[]
  shownSeshId: string | null
  /** The split the shown sesh is in, if any. */
  split: Split | undefined
  /** Draws one sesh. Each is drawn once and stays where it is, so its terminals keep their screens. */
  children: (openSesh: OpenSesh, placement: Placement) => ReactNode
}

const FULL: Rect = { left: 0, top: 0, width: 1, height: 1 }

/**
 * The area that shows the shown sesh, or the panes of the shown split with the bars between them, and the places to
 * drop a sesh while one is dragged.
 */
export function SplitLayout({ seshes, shownSeshId, split, children }: SplitLayoutProps) {
  const area = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const drag = useAppStore((state) => state.seshDrag)

  useEffect(() => {
    const element = area.current
    if (!element) return
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // A dragged row can be redrawn elsewhere mid-drag and then never reports its end, so the document does.
  useEffect(() => {
    const end = (): void => {
      if (useAppStore.getState().seshDrag) useAppStore.getState().setSeshDrag(null)
    }
    document.addEventListener('dragend', end)
    document.addEventListener('drop', end)
    return () => {
      document.removeEventListener('dragend', end)
      document.removeEventListener('drop', end)
    }
  }, [])

  const count = split?.seshIds.length ?? 0
  const layout = split ? drawnLayout(split.layout, count, size.width) : undefined
  const tooNarrow = split !== undefined && layout !== split.layout
  useEffect(() => {
    useAppStore.getState().setSplitTooNarrow(tooNarrow)
  }, [tooNarrow])

  const drawn = useMemo(() => {
    if (!split || !layout) return undefined
    const shares = drawnShares(split, layout)
    return { ...shares, ...paneRects(rowsOf(count, layout), shares.rowShares, shares.columnShares) }
  }, [split, layout, count])

  // Maximised, the shown sesh's pane fills the area, whichever pane was maximised first.
  const maximised = split?.maximised !== undefined && shownSeshId !== null && split.seshIds.includes(shownSeshId)
  const shownIds = maximised || !split ? (shownSeshId === null ? [] : [shownSeshId]) : split.seshIds
  const rects = maximised ? [FULL] : (drawn?.panes ?? [FULL])
  const names = new Map(seshes.map(({ sesh }) => [sesh.id, seshNames(sesh).name]))

  const placement = (seshId: string): Placement => {
    if (!split || !drawn) return { shown: seshId === shownSeshId }
    if (maximised) {
      if (seshId !== shownSeshId) return { shown: false }
      const number = split.seshIds.indexOf(seshId) + 1
      return { shown: true, pane: { rect: FULL, hasKeyboard: true, maximised: { number, of: split.seshIds.length } } }
    }
    const rect = drawn.panes[split.seshIds.indexOf(seshId)]
    return rect ? { shown: true, pane: { rect, hasKeyboard: seshId === shownSeshId } } : { shown: false }
  }

  /** The least share a side of a bar keeps: a pane's least size as a share of the area. */
  const leastShare = (bar: Bar): number =>
    bar.kind === 'column' ? MIN_PANE.width / Math.max(size.width, 1) : MIN_PANE.height / Math.max(size.height, 1)

  const sharesOf = (bar: Bar): readonly number[] =>
    bar.kind === 'row' ? (drawn?.rowShares ?? []) : (drawn?.columnShares[bar.row] ?? [])

  const apply = (bar: Bar, shares: number[]): void => {
    if (!split || !drawn) return
    if (bar.kind === 'row') setSplitShares(split, shares, drawn.columnShares)
    else
      setSplitShares(
        split,
        drawn.rowShares,
        drawn.columnShares.map((row, at) => (at === bar.row ? shares : row)),
      )
  }

  /** How far a bar may move: until the side it moves into is at its least share. */
  const rangeOf = (bar: Bar): { back: number; on: number } => {
    const shares = sharesOf(bar)
    const least = leastShare(bar)
    const before = shares[bar.index] ?? 0
    const after = shares[bar.index + 1] ?? 0
    return { back: Math.max(before - least, 0), on: Math.max(after - least, 0) }
  }

  return (
    <div
      ref={area}
      className={styles.area}
      data-split-layout={layout ?? 'none'}
      data-split-panes={count}
      data-split-maximised={maximised}
    >
      {seshes.map((openSesh) => children(openSesh, placement(openSesh.sesh.id)))}
      {/* No bars while the split is drawn in another layout than its own: the sizes drawn are not the saved ones. */}
      {split &&
        drawn &&
        !tooNarrow &&
        !maximised &&
        drawn.bars.map((bar) => (
          <SplitResizeBar
            key={bar.kind === 'row' ? 'row' : `${bar.row}-${bar.index}`}
            bar={bar}
            extent={() => (bar.kind === 'column' ? size.width : size.height)}
            range={rangeOf(bar)}
            onMove={(delta) => apply(bar, movedShares(sharesOf(bar), bar.index, delta, leastShare(bar)))}
            onEven={() => apply(bar, evenedShares(sharesOf(bar), bar.index))}
          />
        ))}
      {drag && shownIds.length > 0 && (
        <DropZones
          drag={drag}
          shown={shownIds}
          rects={rects}
          name={(seshId) => names.get(seshId) ?? 'this sesh'}
          maximisedPanes={maximised ? split.seshIds : undefined}
        />
      )}
    </div>
  )
}
