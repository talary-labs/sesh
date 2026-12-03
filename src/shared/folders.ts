/**
 * The same folder written two ways (a trailing separator, or on Windows a different case or slash) gives the same
 * key, so folders from the agent, the folder picker and saved settings group together.
 */
export function folderKey(folder: string): string {
  const trimmed = folder.length > 1 ? folder.replace(/[\\/]+$/, '') : folder
  // Windows paths (a drive letter, or backslashes) ignore case and accept either slash.
  if (/^[a-zA-Z]:/.test(trimmed) || trimmed.includes('\\')) return trimmed.replaceAll('/', '\\').toLowerCase()
  return trimmed || folder
}

/** The last part of a folder path, on Windows or Linux. */
export function folderName(folder: string): string {
  return folder.split(/[\\/]/).filter(Boolean).pop() ?? folder
}

/** Whether two paths name the same file or folder, comparing as `folderKey` does. */
export function samePath(a: string, b: string): boolean {
  return folderKey(a) === folderKey(b)
}

/** Whether `folder` is `parent` or lies inside it, comparing as `folderKey` does. */
export function isSameOrInside(folder: string, parent: string): boolean {
  const child = folderKey(folder)
  const base = folderKey(parent)
  if (child === base) return true
  const separator = base.includes('\\') || /^[a-z]:/.test(base) ? '\\' : '/'
  return child.startsWith(base.endsWith(separator) ? base : base + separator)
}

/** The known folder that is the same folder as `folder`, as sesh holds it; undefined when sesh does not know it. */
export function knownFolder(folder: string, known: Iterable<string>): string | undefined {
  const key = folderKey(folder)
  for (const candidate of known) if (folderKey(candidate) === key) return candidate
  return undefined
}
