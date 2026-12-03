/** A shell installed on this computer, as the user picks it. */
export interface ShellChoice {
  /** Stable across runs: `pwsh`, `powershell`, `cmd`, `git-bash`, `wsl`, or the shell's path outside Windows. */
  id: string
  /** The name the user knows it by, such as "Git Bash". */
  name: string
}

/** The installed shells and the default one. */
export interface ShellList {
  shells: ShellChoice[]
  /** The shell a new terminal runs when the user picks none. */
  defaultId: string
  /** The shell sesh chooses when Settings names none. */
  automaticId: string
  /** The name of the shell chosen in Settings when it is no longer installed. */
  missingChoice?: string
}
