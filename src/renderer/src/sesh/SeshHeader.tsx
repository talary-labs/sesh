import {
  Bell,
  Bookmark,
  CircleHelp,
  Coffee,
  PictureInPicture2,
  Pin,
  Plus,
  Settings as SettingsIcon,
  X,
} from 'lucide-react'
import { useMemo, type CSSProperties } from 'react'
import { isDoNotDisturbOn, type DoNotDisturbState } from '../../../shared/do-not-disturb'
import type { OpenSesh, Sesh } from '../../../shared/sesh'
import { seshColour } from '../../../shared/sesh-colours'
import { DoNotDisturbControl, useTimeLeftClock } from '../notifications/DoNotDisturbControl'
import { conversationPin, pinnedConversationIds, seshConversationIds } from '../list/list-view'
import { NOTHING_TO_PIN_TEXT, toggleConversationPin } from '../list/pin-actions'
import { useAppStore } from '../store'
import { statusText } from './sesh-labels'
import { shortcutKey } from '../shortcuts'
import { SplitLayoutSwitch } from '../split/SplitLayoutSwitch'
import { SplitFloatButton } from '../split/SplitFloatButton'
import { Button } from '../components/Button'
import styles from './SeshHeader.module.css'
import { SeshNames } from './SeshNames'
import { FLOATING_TEXT, StatusIcon } from './SeshStatus'

interface SeshHeaderProps {
  /** The shown sesh, or none when no sesh is open. */
  shown: OpenSesh | null
  /** The tabs that float in a window of their own. */
  floatingTabIds: string[]
  onClose: (seshId: string) => void
  onNewSesh: () => void
  onPages: () => void
  /** How many notifications the user has not read. */
  unreadNotifications: number
  /** Whether the count is of the shown sesh's notifications only. */
  unreadThisSeshOnly: boolean
  onNotifications: () => void
  /** Do not disturb for all seshes, and the durations chosen last. */
  doNotDisturb: DoNotDisturbState
  /** Whether the setting keeps the PC awake while any sesh works. */
  keepAwakeForAll: boolean
  onSetKeepAwake: (seshId: string, keepAwake: boolean) => void
  onSettings: () => void
  onHelp: () => void
}

/**
 * The bar along the top: the shown sesh with its Do not disturb, keep-awake, pin and close buttons, then New sesh,
 * Bookmarks, Do not disturb for all seshes, Notifications, Settings and Help. What is done to one tab is on the tab bar below.
 */
export function SeshHeader({
  shown,
  floatingTabIds,
  onClose,
  onNewSesh,
  onPages,
  unreadNotifications,
  unreadThisSeshOnly,
  onNotifications,
  doNotDisturb,
  keepAwakeForAll,
  onSetKeepAwake,
  onSettings,
  onHelp,
}: SeshHeaderProps) {
  const hasWhatsNew = useAppStore((state) => state.hasWhatsNew)
  const now = useTimeLeftClock(doNotDisturb.all?.until)
  // The sesh counts as floating when its conversation does, as on its Active entry.
  const floating = shown !== null && floatingTabIds.includes(shown.sesh.id)
  return (
    <header className={styles.header} aria-label="Shown sesh">
      {shown && (
        <>
          <div
            className={styles.sesh}
            style={{ '--sesh-colour': seshColour(shown.sesh.colour).background } as CSSProperties}
            data-colour={shown.sesh.colour}
            data-state={shown.status.state}
            data-floating={floating}
            title={[shown.sesh.folder, shown.sesh.title, statusText(shown.status), floating && FLOATING_TEXT]
              .filter(Boolean)
              .join('\n')}
          >
            <span className={styles.colour} aria-hidden />
            <StatusIcon status={shown.status} />
            <SeshNames sesh={shown.sesh} classes={styles} />
            {floating && <PictureInPicture2 size={14} className={styles.floatingMark} aria-label={FLOATING_TEXT} />}
          </div>
          <DoNotDisturbControl
            seshId={shown.sesh.id}
            period={shown.sesh.doNotDisturb}
            last={doNotDisturb.lastForSesh}
            coveredByAll={isDoNotDisturbOn(doNotDisturb.all, now)}
          />
          <KeepAwakeSwitch
            seshId={shown.sesh.id}
            chosen={shown.sesh.keepAwake ?? false}
            forAll={keepAwakeForAll}
            onSet={onSetKeepAwake}
          />
          <PinSwitch sesh={shown.sesh} />
          <Button
            icon={X}
            data-close-sesh
            tooltip={`Close this sesh: its conversation ends and is kept, to open again later (${shortcutKey('close-sesh')})`}
            onClick={() => onClose(shown.sesh.id)}
          />
          <SplitLayoutSwitch />
          <SplitFloatButton />
        </>
      )}
      <div className={styles.app}>
        <Button
          icon={Plus}
          label="New sesh"
          tooltip={`Start a new sesh in a folder (${shortcutKey('new-sesh')})`}
          onClick={onNewSesh}
        />
        <Button
          icon={Bookmark}
          label="Bookmarks"
          data-pages-button
          tooltip={`Your bookmarks, your browser's favourites and the pages you visit often, by site, with a search (${shortcutKey('pages')})`}
          onClick={onPages}
        />
        <DoNotDisturbControl period={doNotDisturb.all} last={doNotDisturb.lastForAll} />
        <Button
          icon={Bell}
          label="Notifications"
          className={styles.notifications}
          data-unread={unreadNotifications}
          tooltip={`${unreadText(unreadNotifications, unreadThisSeshOnly)} When seshes finished, asked or stopped (${shortcutKey('notifications')})`}
          onClick={onNotifications}
        >
          {unreadNotifications > 0 && (
            <span className={styles.badge} aria-hidden>
              {unreadNotifications > 99 ? '99+' : unreadNotifications}
            </span>
          )}
        </Button>
        <Button
          icon={SettingsIcon}
          label="Settings"
          tooltip={`Font, text size, where Claude Code is and web windows (${shortcutKey('settings')})`}
          onClick={onSettings}
        />
        <Button
          icon={CircleHelp}
          label="Help"
          className={hasWhatsNew ? styles.hasNew : undefined}
          data-whats-new={hasWhatsNew}
          tooltip={`What a sesh is, and every keyboard shortcut (${shortcutKey('help')})${hasWhatsNew ? ". sesh was updated: What's new, at the top of Help, shows what changed" : ''}`}
          onClick={onHelp}
        />
      </div>
    </header>
  )
}

function unreadText(count: number, thisSeshOnly: boolean): string {
  const where = thisSeshOnly ? ' in this sesh' : ''
  if (count === 0) return `No unread notifications${where}.`
  return count === 1 ? `1 unread notification${where}.` : `${count} unread notifications${where}.`
}

interface KeepAwakeSwitchProps {
  seshId: string
  /** Whether this sesh is chosen to keep the PC awake. */
  chosen: boolean
  /** Whether the setting keeps the PC awake for every sesh, so this switch changes nothing. */
  forAll: boolean
  onSet: (seshId: string, keepAwake: boolean) => void
}

/** Keeps the PC from sleeping while the sesh works: one icon, lit when on. */
function KeepAwakeSwitch({ seshId, chosen, forAll, onSet }: KeepAwakeSwitchProps) {
  const tooltip = forAll
    ? 'The PC stays awake while this sesh works, as the setting "Keep the PC awake while seshes work" is on for every sesh. Turn it off in Settings to choose sesh by sesh'
    : chosen
      ? 'The PC stays awake while this sesh works: while Claude works, while its helpers or background commands run, and while it waits for work it said runs elsewhere. With Modern Standby the screen stays on then too. Click to let the PC sleep as usual'
      : 'Keep the PC awake while this sesh works: while Claude works, while its helpers or background commands run, and while it waits for work it said runs elsewhere. With Modern Standby the screen stays on then too'
  return (
    <Button
      icon={Coffee}
      aria-pressed={forAll || chosen}
      aria-disabled={forAll}
      data-keep-awake={forAll ? 'all' : chosen}
      tooltip={tooltip}
      onClick={() => {
        if (!forAll) onSet(seshId, !chosen)
      }}
    />
  )
}

/** Pins the sesh's conversation in Pinned, under its folder: one icon, lit when pinned. */
function PinSwitch({ sesh }: { sesh: Sesh }) {
  const pins = useAppStore((state) => state.pins)
  const pin = useMemo(() => conversationPin(seshConversationIds(sesh), pinnedConversationIds(pins)), [sesh, pins])
  const nothingToPin = !pin.pinned && pin.id === undefined
  return (
    <Button
      icon={Pin}
      aria-pressed={pin.pinned}
      disabled={nothingToPin}
      data-pin-conversation={pin.pinned}
      tooltip={
        pin.pinned
          ? 'This conversation is pinned: it is listed in Pinned, under its folder. Click to unpin it'
          : nothingToPin
            ? NOTHING_TO_PIN_TEXT
            : 'Pin this conversation, so it is listed in Pinned under its folder, at hand after it closes. Also in its right-click menu in the list'
      }
      onClick={() => toggleConversationPin(pin, sesh.folder)}
    />
  )
}
