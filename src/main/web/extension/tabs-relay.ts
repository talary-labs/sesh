import type { Socket } from 'node:net'
import type { Readable, Writable } from 'node:stream'

/**
 * The longest frame carried, as `protocol.ts` allows. Kept here rather than imported, so the host's script needs no
 * other file of sesh's and can be copied out of sesh's install.
 */
export const RELAY_MAX_FRAME_BYTES = 8 * 1024 * 1024

/** Splits a byte stream into whole native messaging frames, each kept with its 4-byte length. */
export class RawFrames {
  private buffered = Buffer.alloc(0)

  /** Takes the next bytes and returns the frames they complete. Throws on a frame longer than `RELAY_MAX_FRAME_BYTES`. */
  push(chunk: Buffer): Buffer[] {
    this.buffered = Buffer.concat([this.buffered, chunk])
    const frames: Buffer[] = []
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32LE(0)
      if (length > RELAY_MAX_FRAME_BYTES) throw new Error(`a message of ${length} bytes is too long`)
      if (this.buffered.length < 4 + length) break
      frames.push(this.buffered.subarray(0, 4 + length))
      this.buffered = this.buffered.subarray(4 + length)
    }
    return frames
  }
}

export interface RelayOptions {
  /** What the browser sends. */
  input: Readable
  /** Where the browser reads. */
  output: Writable
  /** Opens a connection to sesh. */
  connect: () => Socket
  /** How long to wait before trying sesh again. */
  retryMs?: number
  /** Called once when either side has closed. */
  onEnd: () => void
}

/**
 * Carries native messaging frames between the browser and sesh: until sesh is reached it tries again every `retryMs`
 * and keeps only the browser's first frame, the extension's hello, as sesh asks for the tabs once reached. Ends when
 * either side closes, or the browser sends a frame too long to be real.
 */
export function relay({ input, output, connect, retryMs = 1000, onEnd }: RelayOptions): void {
  let sesh: Socket | undefined
  let hello: Buffer | undefined
  let ended = false
  let retry: NodeJS.Timeout | undefined
  const end = (): void => {
    if (ended) return
    ended = true
    clearTimeout(retry)
    sesh?.destroy()
    onEnd()
  }

  const frames = new RawFrames()
  input.on('data', (chunk: Buffer) => {
    let complete: Buffer[]
    try {
      complete = frames.push(chunk)
    } catch {
      end()
      return
    }
    for (const frame of complete) {
      if (sesh) sesh.write(frame)
      else hello ??= frame
    }
  })
  input.on('end', end)
  input.on('error', end)

  const attempt = (): void => {
    if (ended) return
    const socket = connect()
    socket.once('connect', () => {
      if (ended) {
        socket.destroy()
        return
      }
      sesh = socket
      if (hello) socket.write(hello)
      socket.on('data', (chunk: Buffer) => output.write(chunk))
      socket.on('close', end)
      socket.on('error', end)
    })
    socket.once('error', () => {
      if (sesh === socket) return
      socket.destroy()
      retry = setTimeout(attempt, retryMs)
    })
  }
  attempt()
}
