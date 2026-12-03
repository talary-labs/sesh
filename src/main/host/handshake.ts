import { createHmac, timingSafeEqual } from 'node:crypto'

/** The app's proof that it knows the token, for the host's challenge. */
export function appProof(token: string, hostNonce: string): string {
  return createHmac('sha256', token).update(`app:${hostNonce}`).digest('hex')
}

/** The host's proof that it knows the token, for the app's nonce. */
export function hostProof(token: string, appNonce: string): string {
  return createHmac('sha256', token).update(`host:${appNonce}`).digest('hex')
}

/** Whether a proof is the one expected, compared in constant time. */
export function proofMatches(expected: string, given: string): boolean {
  const a = Buffer.from(expected)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** What the app does with a host it reached, from what each side is. */
export type HostDecision = 'use' | 'replace' | 'ask'

export interface HostVersion {
  protocol: number
  build: string
}

/**
 * Uses a host that matches. An idle host that does not match is replaced; a busy one is used while it speaks the same
 * protocol, else the user is asked, as replacing it stops their seshes.
 */
export function hostDecision(ours: HostVersion, theirs: HostVersion, runningCount: number): HostDecision {
  if (ours.protocol === theirs.protocol && ours.build === theirs.build) return 'use'
  if (runningCount === 0) return 'replace'
  return ours.protocol === theirs.protocol ? 'use' : 'ask'
}
