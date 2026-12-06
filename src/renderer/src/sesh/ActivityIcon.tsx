import { CircleCheck, LoaderCircle, MessageCircleQuestionMark } from 'lucide-react'
import { NO_BACKGROUND_WORK, type BackgroundWork, type ShownActivity } from '../../../shared/sesh'
import { activityText } from '../../../shared/activity-text'
import { BackgroundMark } from './BackgroundMark'
import styles from './ActivityIcon.module.css'

const ICONS = {
  working: { icon: LoaderCircle, className: styles.working },
  question: { icon: MessageCircleQuestionMark, className: styles.question },
  done: { icon: CircleCheck, className: styles.done },
}

interface ActivityIconProps {
  activity: ShownActivity
  /** What the agent still runs in the background, for the background activity. */
  background?: BackgroundWork
  /** The sesh it shows, so its declared wait can be ended from the background list. */
  seshId: string
  size?: number
}

/**
 * What an open sesh's agent does: working on a turn, waiting for the user, done with a turn not looked at yet, or free
 * while its background work runs. For any row or tab that shows an open sesh.
 */
export function ActivityIcon({ activity, background = NO_BACKGROUND_WORK, seshId, size = 14 }: ActivityIconProps) {
  if (activity === 'background') return <BackgroundMark background={background} seshId={seshId} size={size} />
  const { icon: Icon, className } = ICONS[activity]
  return <Icon size={size} className={className} role="img" aria-label={activityText(activity)} />
}
