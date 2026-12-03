import { readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Whether a folder is a git worktree: its `.git` is a file whose `gitdir:` points into a repo's `worktrees` folder.
 * A folder that cannot be read counts as a plain folder.
 */
export async function isWorktree(folder: string): Promise<boolean> {
  let text: string
  try {
    text = await readFile(path.join(folder, '.git'), 'utf8')
  } catch {
    // Missing, unreadable, or a folder (a repo's own checkout).
    return false
  }
  const gitdir = /^gitdir:\s*(.+?)\s*$/m.exec(text)?.[1]
  if (!gitdir) return false
  return path.basename(path.dirname(path.resolve(folder, gitdir))) === 'worktrees'
}

/**
 * Answers at once from what is known, counting a folder not checked yet as plain, and checks unknown folders in the
 * background one at a time, so a drive that does not answer holds up neither the caller nor other file reads.
 * `onWorktree` is called when a folder turns out to be a worktree.
 */
export function cachedWorktreeCheck(
  onWorktree: () => void,
  check: (folder: string) => Promise<boolean> = isWorktree,
): (folder: string) => boolean {
  const known = new Map<string, boolean>()
  const queued = new Set<string>()
  let running = false

  const runQueue = async (): Promise<void> => {
    running = true
    for (const folder of queued) {
      const worktree = await check(folder).catch(() => false)
      known.set(folder, worktree)
      queued.delete(folder)
      if (worktree) onWorktree()
    }
    running = false
  }

  return (folder) => {
    const worktree = known.get(folder)
    if (worktree !== undefined) return worktree
    queued.add(folder)
    if (!running) void runQueue()
    return false
  }
}
