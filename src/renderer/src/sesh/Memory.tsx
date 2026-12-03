import { formatBytes, isLarge } from '../../../shared/memory'
import styles from './Memory.module.css'

/** A sesh's memory for its tooltip; nothing until it has been measured. */
export function memoryLine(bytes: number | undefined): string | undefined {
  if (bytes === undefined) return undefined
  const size = formatBytes(bytes)
  return isLarge(bytes)
    ? `Memory: ${size}, which is large (its conversation, terminals and what they started)`
    : `Memory: ${size} (its conversation, terminals and what they started)`
}

/** A sesh's memory, shown in its row only when large, so it stands out. */
export function LargeMemory({ bytes }: { bytes: number | undefined }) {
  if (bytes === undefined || !isLarge(bytes)) return null
  return (
    <span className={styles.large} data-testid="large-memory">
      {formatBytes(bytes)}
    </span>
  )
}
