import { Maximize2, Minimize2, PanelTopClose } from 'lucide-react'
import type { CSSProperties } from 'react'
import { shownActivity, type OpenSesh } from '../../../shared/sesh'
import { seshColour } from '../../../shared/sesh-colours'
import { ActivityIcon } from '../sesh/ActivityIcon'
import { SeshNames } from '../sesh/SeshNames'
import { StatusIcon } from '../sesh/SeshStatus'
import { Button } from '../components/Button'
import { shortcutKey } from '../shortcuts'
import { endSeshDrag, leaveSplit, maximisePane, showAllPanes, startSeshDrag } from './split-actions'
import styles from './Split.module.css'

interface PaneHeaderProps {
  openSesh: OpenSesh
  /** Whether this pane has the keyboard, which fills the header with the sesh's colour. */
  hasKeyboard: boolean
  /** Set while this pane fills the split: which pane it is, counted from 1, of how many. */
  maximised?: { number: number; of: number } | undefined
}

/**
 * The line at the top of a pane of a split: which sesh it is, what its agent does, and the buttons to maximise the
 * pane and to take the sesh out of the split.
 */
export function PaneHeader({ openSesh, hasKeyboard, maximised }: PaneHeaderProps) {
  const { sesh, status, activity, background } = openSesh
  const agent = shownActivity(status, activity, background)
  const colour = seshColour(sesh.colour)
  const key = shortcutKey('maximise-pane')
  const toggle = (): void => (maximised ? showAllPanes(sesh.id) : maximisePane(sesh.id))
  const hint = maximised
    ? 'This pane is maximised: the other panes of the split are hidden. Double-click to show all panes again'
    : `${hasKeyboard ? 'This pane has the keyboard' : 'Click to give this pane the keyboard'}. Drag onto another pane to swap them. Double-click to maximise`
  return (
    <header
      className={styles.header}
      style={{ '--sesh-colour': colour.background, '--sesh-text': colour.text } as CSSProperties}
      data-pane-header={sesh.id}
      data-has-keyboard={hasKeyboard}
      data-maximised={maximised !== undefined}
      draggable={!maximised}
      title={`${sesh.folder}\n${hint}`}
      onDragStart={(event) => startSeshDrag(event.dataTransfer, { seshId: sesh.id, from: 'pane' })}
      onDragEnd={endSeshDrag}
      onDoubleClick={(event) => {
        // Not for a double-click on one of the header's buttons.
        if (!(event.target as HTMLElement).closest('button')) toggle()
      }}
    >
      <span className={styles.dot} aria-hidden />
      {agent ? (
        <ActivityIcon activity={agent} background={background} seshId={sesh.id} />
      ) : (
        <StatusIcon status={status} />
      )}
      <SeshNames sesh={sesh} classes={styles} />
      {maximised && (
        <span className={styles.maximised} data-maximised-mark>
          Maximised, {maximised.number} of {maximised.of}
        </span>
      )}
      {maximised ? (
        <Button
          className={styles.showAll}
          icon={Minimize2}
          label="Show all"
          data-show-all={sesh.id}
          tooltip={`Show all panes again (${key})`}
          onClick={() => showAllPanes(sesh.id)}
        />
      ) : (
        <Button
          className={styles.paneButton}
          icon={Maximize2}
          data-maximise={sesh.id}
          tooltip={`Maximise this pane: it fills the split, and the other panes stay in the split, hidden (${key}, or double-click this header)`}
          onClick={() => maximisePane(sesh.id)}
        />
      )}
      <Button
        className={styles.paneButton}
        icon={PanelTopClose}
        data-take-out={sesh.id}
        tooltip="Take this sesh out of the split. It stays open, on its own"
        onClick={() => leaveSplit(sesh.id)}
      />
    </header>
  )
}
