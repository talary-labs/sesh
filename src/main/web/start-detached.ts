import { spawn } from 'node:child_process'

/** Starts a program on its own, with no window or output of sesh's, so it lives on after sesh quits. */
export function startDetached(program: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { detached: true, stdio: 'ignore', windowsHide: true })
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
    child.once('error', reject)
  })
}
