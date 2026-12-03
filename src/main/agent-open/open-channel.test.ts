import { readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { tokenSecret } from './open-channel'

const tempDir = useTempDir()

describe('tokenSecret', () => {
  it('makes the secret once and keeps it, leaving no temporary file', () => {
    const dir = tempDir()
    const file = path.join(dir, 'open-secret')
    const first = tokenSecret(file)
    expect(first.length).toBe(32)
    expect(tokenSecret(file).equals(first)).toBe(true)
    expect(readdirSync(dir)).toEqual(['open-secret'])
  })

  it('replaces a file that holds no secret', () => {
    const file = path.join(tempDir(), 'open-secret')
    writeFileSync(file, 'broken')
    const secret = tokenSecret(file)
    expect(secret.length).toBe(32)
    expect(tokenSecret(file).equals(secret)).toBe(true)
  })
})
