import { connect } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { newPipePath, OpenServer, type OpenHandler } from './open-server'
import { parseAnswer, parseRequest, type OpenAnswer } from './protocol'

const servers: OpenServer[] = []
afterEach(() => {
  for (const server of servers.splice(0)) server.stop()
})

async function serve(page: OpenHandler, requestTimeoutMs?: number): Promise<OpenServer> {
  const server = new OpenServer(newPipePath(), { page }, { requestTimeoutMs })
  servers.push(server)
  await server.listen()
  return server
}

/** Sends raw text and reads the answer line. */
function send(pipe: string, text: string): Promise<OpenAnswer | undefined> {
  return new Promise((resolve, reject) => {
    let received = ''
    const socket = connect(pipe, () => socket.write(text))
    socket.setEncoding('utf8')
    socket.on('data', (chunk: string) => (received += chunk))
    socket.on('error', reject)
    socket.on('close', () => resolve(parseAnswer(received.split('\n')[0] ?? '')))
  })
}

const request = (token: string, target = 'https://example.com/'): string =>
  JSON.stringify({ version: 1, token, kind: 'page', target }) + '\n'

describe('parseRequest', () => {
  it('takes a request of this version and refuses anything else', () => {
    expect(parseRequest(request('t').trim())).toEqual({
      version: 1,
      token: 't',
      kind: 'page',
      target: 'https://example.com/',
    })
    expect(parseRequest('{"version":2,"token":"t","kind":"page","target":"x"}')).toBeUndefined()
    expect(parseRequest('{"version":1,"token":"t","kind":"file","target":"x"}')).toBeUndefined()
    expect(parseRequest('{"version":1,"token":"","kind":"page","target":"x"}')).toBeUndefined()
    expect(parseRequest('{"version":1,"token":"t","kind":"page","target":"x","browser":"chrome"}')).toMatchObject({
      browser: 'chrome',
    })
    expect(parseRequest('{"version":1,"token":"t","kind":"page","target":"x","browser":3}')).toBeUndefined()
    expect(parseRequest('not json')).toBeUndefined()
    expect(parseRequest('[1]')).toBeUndefined()
  })
})

describe('OpenServer', () => {
  it('hands a request to the handler for the sesh its token names', async () => {
    const calls: [string, string][] = []
    const server = await serve((seshId, target) => {
      calls.push([seshId, target])
      return Promise.resolve({ outcome: 'opened', message: 'Opened.' })
    })
    const token = server.tokenFor('sesh-1')
    expect(server.tokenFor('sesh-1')).toBe(token)
    expect(server.tokenFor('sesh-2')).not.toBe(token)
    expect(await send(server.pipe, request(token))).toEqual({ outcome: 'opened', message: 'Opened.' })
    expect(calls).toEqual([['sesh-1', 'https://example.com/']])
  })

  it('hands the browser a request names to the handler', async () => {
    const calls: (string | undefined)[] = []
    const server = await serve((_seshId, _target, { browser }) => {
      calls.push(browser)
      return Promise.resolve({ outcome: 'opened', message: 'Opened.' })
    })
    const token = server.tokenFor('sesh-1')
    const named = JSON.stringify({ version: 1, token, kind: 'page', target: 'https://example.com/', browser: 'brave' })
    await send(server.pipe, named + '\n')
    await send(server.pipe, request(token))
    expect(calls).toEqual(['brave', undefined])
  })

  it('answers not open for a token it does not know, or no longer knows', async () => {
    const server = await serve(() => Promise.resolve({ outcome: 'opened', message: '' }))
    const token = server.tokenFor('sesh-1')
    server.drop('sesh-1')
    expect(await send(server.pipe, request(token))).toMatchObject({ outcome: 'not-open' })
    expect(await send(server.pipe, request('made-up'))).toMatchObject({ outcome: 'not-open' })
  })

  it('answers a problem for a broken request, an overlong one and a handler that fails', async () => {
    const server = await serve(() => Promise.reject(new Error('boom')))
    const token = server.tokenFor('sesh-1')
    expect(await send(server.pipe, 'nonsense\n')).toMatchObject({ outcome: 'problem' })
    expect(await send(server.pipe, 'x'.repeat(20_000))).toMatchObject({ outcome: 'problem' })
    expect(await send(server.pipe, request(token))).toEqual({
      outcome: 'problem',
      message: 'sesh could not open it: Error: boom',
    })
  })
  it('hangs up on a program that sends nothing, but waits for a page that is slow to open', async () => {
    const server = await serve(
      () => new Promise((resolve) => setTimeout(() => resolve({ outcome: 'opened', message: 'Opened.' }), 200)),
      50,
    )
    expect(await send(server.pipe, '')).toBeUndefined()
    expect(await send(server.pipe, request(server.tokenFor('sesh-1')))).toMatchObject({ outcome: 'opened' })
  })
})
