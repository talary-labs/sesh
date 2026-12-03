import { appendFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { JsonLinesFollower } from './json-lines-follower'

const tempDir = useTempDir()

function follow(file: string): { follower: JsonLinesFollower; records: unknown[] } {
  const records: unknown[] = []
  return { follower: new JsonLinesFollower(file, (record) => records.push(record)), records }
}

describe('JsonLinesFollower', () => {
  it('does nothing while the file does not exist', () => {
    const { follower, records } = follow(path.join(tempDir(), 'missing.jsonl'))
    follower.readNew()
    expect(records).toEqual([])
  })

  it('reads only new complete lines, holding a partial line until it is finished', () => {
    const file = path.join(tempDir(), 'events.jsonl')
    writeFileSync(file, '{"n":1}\n{"n":')
    const { follower, records } = follow(file)
    follower.readNew()
    expect(records).toEqual([{ n: 1 }])
    appendFileSync(file, '2}\n\n{"n":3}\n')
    follower.readNew()
    follower.readNew()
    expect(records).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
  })

  it('skips lines that are not JSON', () => {
    const file = path.join(tempDir(), 'events.jsonl')
    writeFileSync(file, 'oops\n{"n":1}\n')
    const { follower, records } = follow(file)
    follower.readNew()
    expect(records).toEqual([{ n: 1 }])
  })

  it('keeps characters split across reads intact', () => {
    const file = path.join(tempDir(), 'events.jsonl')
    const bytes = Buffer.from('{"t":"café ☕"}\n')
    writeFileSync(file, bytes.subarray(0, 11))
    const { follower, records } = follow(file)
    follower.readNew()
    appendFileSync(file, bytes.subarray(11))
    follower.readNew()
    expect(records).toEqual([{ t: 'café ☕' }])
  })

  it('starts again from the top when the file shrinks', () => {
    const file = path.join(tempDir(), 'events.jsonl')
    writeFileSync(file, '{"n":1}\n{"n":2}\n')
    const { follower, records } = follow(file)
    follower.readNew()
    writeFileSync(file, '{"n":3}\n')
    follower.readNew()
    expect(records).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
  })
})

describe('JsonLinesFollower on large files', () => {
  it('reads a large file a chunk at a time', () => {
    const file = path.join(tempDir(), 'big.jsonl')
    const line = JSON.stringify({ pad: 'x'.repeat(1000) }) + '\n'
    writeFileSync(file, line.repeat(3000))
    const { follower, records } = follow(file)
    expect(follower.readNew()).toBe(true)
    let reads = 1
    while (follower.readNew()) reads++
    expect(reads).toBeGreaterThan(1)
    expect(records).toHaveLength(3000)
  })

  it('skips lines that cannot match without parsing them', () => {
    const file = path.join(tempDir(), 'events.jsonl')
    writeFileSync(file, '{"keep":1}\n{"drop":2}\n')
    const records: unknown[] = []
    new JsonLinesFollower(file, (record) => records.push(record), {
      mightMatch: (text) => text.includes('keep'),
    }).readNew()
    expect(records).toEqual([{ keep: 1 }])
  })
})

describe('JsonLinesFollower reading without blocking', () => {
  it('reads a file in chunks of the chosen size', async () => {
    const file = path.join(tempDir(), 'events.jsonl')
    writeFileSync(file, '{"n":1}\n{"n":2}\n{"n":3}\n')
    const records: unknown[] = []
    const follower = new JsonLinesFollower(file, (record) => records.push(record), { chunkBytes: 10 })
    let reads = 1
    while (await follower.readNextAsync()) reads++
    expect(reads).toBeGreaterThan(1)
    expect(records).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }])
  })

  it('does nothing while the file does not exist', async () => {
    const { follower, records } = follow(path.join(tempDir(), 'missing.jsonl'))
    expect(await follower.readNextAsync()).toBe(false)
    expect(records).toEqual([])
  })

  it('carries on where an earlier follower stopped, at the end of a line', async () => {
    const file = path.join(tempDir(), 'events.jsonl')
    writeFileSync(file, '{"n":1}\n{"n":')
    const first = follow(file)
    await first.follower.readNextAsync()
    expect(first.follower.lineEndOffset).toBe(8)
    appendFileSync(file, '2}\n')
    await first.follower.readNextAsync()
    const offset = first.follower.lineEndOffset
    expect(offset).toBe(16)

    appendFileSync(file, '{"n":3}\n')
    const records: unknown[] = []
    const second = new JsonLinesFollower(file, (record) => records.push(record), { startOffset: offset })
    await second.readNextAsync()
    expect(records).toEqual([{ n: 3 }])
  })
})
