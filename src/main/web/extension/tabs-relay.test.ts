import { connect, createServer, type Server, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it } from 'vitest'
import { newPipePath } from '../../agent-open/open-server'
import { until } from '../../test/until'
import { FrameReader, MAX_FRAME_BYTES, frame } from './protocol'
import { RELAY_MAX_FRAME_BYTES, RawFrames, relay } from './tabs-relay'

const servers: Server[] = []
afterEach(() => {
  for (const server of servers.splice(0)) server.close()
})

/** sesh's end: listens on a new pipe and keeps what arrives, with the connection to answer on. */
async function sesh(pipe: string): Promise<{ received: unknown[]; client: () => Socket | undefined }> {
  const received: unknown[] = []
  let client: Socket | undefined
  const server = createServer((socket) => {
    client = socket
    const reader = new FrameReader()
    socket.on('data', (chunk: Buffer) => received.push(...reader.push(chunk)))
  })
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(pipe, resolve))
  return { received, client: () => client }
}

/** The browser's end of a relay to `pipe`. */
function browser(pipe: string) {
  const input = new PassThrough()
  const output = new PassThrough()
  const fromSesh: unknown[] = []
  const reader = new FrameReader()
  output.on('data', (chunk: Buffer) => fromSesh.push(...reader.push(chunk)))
  let ended = false
  relay({ input, output, connect: () => connect(pipe), retryMs: 20, onEnd: () => (ended = true) })
  return { input, fromSesh, ended: () => ended }
}

describe('RawFrames', () => {
  it("allows the same longest frame as sesh's protocol", () => {
    expect(RELAY_MAX_FRAME_BYTES).toBe(MAX_FRAME_BYTES)
  })

  it('splits whole frames however the bytes come, and refuses one too long to be real', () => {
    const bytes = Buffer.concat([frame({ a: 1 }), frame({ b: 2 })])
    const frames = new RawFrames()
    const read = [...frames.push(bytes.subarray(0, 5)), ...frames.push(bytes.subarray(5))]
    expect(read.map((one) => one.toString('hex'))).toEqual(
      [frame({ a: 1 }), frame({ b: 2 })].map((one) => one.toString('hex')),
    )
    const long = Buffer.alloc(4)
    long.writeUInt32LE(MAX_FRAME_BYTES + 1)
    expect(() => new RawFrames().push(long)).toThrow(/too long/)
  })
})

describe('relay', () => {
  it('keeps only the hello until sesh is reached, then carries frames both ways', async () => {
    const pipe = newPipePath()
    const ends = browser(pipe)
    ends.input.write(frame({ type: 'hello' }))
    ends.input.write(frame({ type: 'tabs', windows: [] }))
    await new Promise((resolve) => setTimeout(resolve, 60))
    const side = await sesh(pipe)
    await until(() => side.received.length === 1)
    expect(side.received).toEqual([{ type: 'hello' }])
    ends.input.write(frame({ type: 'tabs', windows: [1] }))
    await until(() => side.received.length === 2)
    side.client()?.write(frame({ type: 'sync' }))
    await until(() => ends.fromSesh.length === 1)
    expect(ends.fromSesh).toEqual([{ type: 'sync' }])
  })

  it('ends when the browser closes its end, or sesh closes', async () => {
    const pipe = newPipePath()
    const side = await sesh(pipe)
    const first = browser(pipe)
    await until(() => side.client() !== undefined)
    first.input.end()
    await until(first.ended)
    const second = browser(pipe)
    await until(() => side.client() !== undefined)
    second.input.write(frame({ type: 'hello' }))
    await until(() => side.received.length === 1)
    side.client()?.destroy()
    await until(second.ended)
  })

  it('ends on a frame too long to be real', async () => {
    const ends = browser(newPipePath())
    const long = Buffer.alloc(4)
    long.writeUInt32LE(MAX_FRAME_BYTES + 1)
    ends.input.write(long)
    await until(ends.ended)
  })
})
