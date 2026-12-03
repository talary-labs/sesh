/**
 * Paths that leave the computer or name a device rather than a file. Windows reaches a network path (`\\host\share`)
 * by signing in to the host with the user's credentials, so sesh never touches one a file merely names.
 */

/** A network (UNC) or device path: it starts with two slashes or backslashes in any mix. */
export function isRemoteOrDevicePath(filePath: string): boolean {
  return /^[\\/]{2}/.test(filePath)
}

/** A device or long path of Windows' own namespace, such as `\\.\pipe\x` or `\\?\C:\x`. */
export function isDevicePath(filePath: string): boolean {
  return /^[\\/]{2}[.?](?:[\\/]|$)/.test(filePath)
}

/** The network share a UNC path is on (`host\share`, lower case); undefined for any other path. */
export function shareOf(filePath: string): string | undefined {
  if (isDevicePath(filePath)) return undefined
  const match = /^[\\/]{2}([^\\/]+)[\\/]+([^\\/]+)/.exec(filePath)
  return match ? `${match[1]}\\${match[2]}`.toLowerCase() : undefined
}

/**
 * Whether sesh may open `filePath` for a sesh in `seshFolder` without the user choosing it: a local path, or a path on
 * the network share the sesh's folder itself is on. Never a device path.
 */
export function isReachableFor(filePath: string, seshFolder: string): boolean {
  if (!isRemoteOrDevicePath(filePath)) return true
  const share = shareOf(filePath)
  return share !== undefined && share === shareOf(seshFolder)
}
