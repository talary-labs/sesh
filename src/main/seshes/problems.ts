import { accessSync, constants, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import type { LaunchProblem } from '../../shared/sesh'
import { errorMessage } from '../../shared/errors'

/** Why a sesh could not start, in words for the user. (The agent-not-found message comes from `locateAgent`.) */
export function folderUnavailable(folder: string): LaunchProblem {
  return {
    kind: 'folder-unavailable',
    message: `The folder ${folder} cannot be opened. It may have been moved, deleted or disconnected. Choose another folder.`,
  }
}

export function launchFailed(agentPath: string, error: unknown): LaunchProblem {
  const reason = errorMessage(error)
  return { kind: 'launch-failed', message: `Claude Code could not be started from ${agentPath}: ${reason}` }
}

export function conversationMissing(): LaunchProblem {
  return {
    kind: 'conversation-missing',
    message: 'The conversation can no longer be found. It may have been removed from this computer.',
  }
}

/**
 * Why a restored sesh's folder cannot be used, or undefined when it can: not found when its drive or share is there,
 * not reached when the drive or share itself is missing.
 */
export function restoreProblem(folder: string): string | undefined {
  if (isUsableFolder(folder)) return undefined
  const root = path.parse(folder).root
  return root && !existsSync(root)
    ? `The folder ${folder} cannot be reached. Its drive or network share is not connected. Connect it, then try again.`
    : `The folder ${folder} cannot be found. It may have been moved or deleted. Put it back, then try again.`
}

/** Whether the folder is an absolute path to a folder that can be read. */
export function isUsableFolder(folder: string): boolean {
  if (!path.isAbsolute(folder)) return false
  try {
    accessSync(folder, constants.R_OK)
    return statSync(folder).isDirectory()
  } catch {
    return false
  }
}
