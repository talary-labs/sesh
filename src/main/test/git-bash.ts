import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

/** The bash Claude Code runs commands in: Git Bash on Windows, found next to git; undefined when there is none. */
export function gitBash(): string | undefined {
  if (process.platform !== 'win32') return '/bin/bash'
  try {
    const git = execFileSync('where.exe', ['git'], { encoding: 'utf8' }).split(/\r?\n/)[0]?.trim()
    // git.exe is in cmd, bin or mingw64\bin of the Git folder, and bash.exe in its bin.
    for (let dir = git ? path.dirname(git) : undefined; dir && dir !== path.dirname(dir); dir = path.dirname(dir)) {
      const bash = path.join(dir, 'bin', 'bash.exe')
      if (existsSync(bash)) return bash
    }
    return undefined
  } catch {
    return undefined
  }
}
