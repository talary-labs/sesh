/**
 * Reads an environment variable whatever its letter case. Windows treats names case-insensitively ("Path", "ComSpec"),
 * but a plain copy of the environment, as passed around here, does not.
 */
export function envVar(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const upper = name.toUpperCase()
  return env[name] ?? Object.entries(env).find(([key]) => key.toUpperCase() === upper)?.[1]
}
