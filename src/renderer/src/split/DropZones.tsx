import { useState, type DragEvent } from 'react'
import { rectStyle, type Rect } from './pane-rects'
import { dropZones, type SeshDrag } from './drop-zones'
import { PANE_DRAG_TYPE, SESH_DRAG_TYPE, dropOnZone } from './split-actions'
import { useAppStore } from '../store'
import styles from './Split.module.css'

interface DropZonesProps {
  drag: SeshDrag
  /** The seshes in view, in pane order, and where each is. */
  shown: readonly string[]
  rects: readonly Rect[]
  name: (seshId: string) => string
  /** Set while one pane fills the split: every sesh of the split, the hidden ones too. */
  maximisedPanes?: readonly string[] | undefined
}

function carriesSesh(event: DragEvent): boolean {
  const { types } = event.dataTransfer
  return types.includes(SESH_DRAG_TYPE) || types.includes(PANE_DRAG_TYPE)
}

/** The places to drop a dragged sesh on what the window shows, each saying what a drop there does. */
export function DropZones({ drag, shown, rects, name, maximisedPanes }: DropZonesProps) {
  const [over, setOver] = useState<string | null>(null)
  const offered = dropZones(shown, rects, drag, name, maximisedPanes)
  if (!offered) return null
  if ('refused' in offered) {
    return (
      <div className={styles.zones} data-split-zones="refused">
        <p className={styles.refused}>{offered.refused}</p>
      </div>
    )
  }
  return (
    <div className={styles.zones} data-split-zones="open">
      {offered.zones.map((zone) => (
        <div
          key={zone.key}
          className={styles.zone}
          style={rectStyle(zone.rect)}
          data-zone={zone.key}
          data-over={over === zone.key}
          onDragOver={(event) => {
            if (!carriesSesh(event)) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setOver(zone.key)
          }}
          onDragLeave={() => setOver((current) => (current === zone.key ? null : current))}
          onDrop={(event) => {
            event.preventDefault()
            useAppStore.getState().setSeshDrag(null)
            dropOnZone(drag.seshId, zone.action)
          }}
        >
          {zone.label}
        </div>
      ))}
    </div>
  )
}
