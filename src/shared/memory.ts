/** Memory above this stands out. */
export const LARGE_BYTES = 2 * 1024 ** 3

/** Memory in the units people read it in: MB below a gigabyte, GB with one decimal above. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`
}

export function isLarge(bytes: number): boolean {
  return bytes > LARGE_BYTES
}
