import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, folder, hostInfo, hostTerminals, isRunning, killHost, launchSesh, test } from './harness'

const ROOT = path.resolve(__dirname, '..')

test('a sesh keeps running while sesh is closed, and comes back with its output and taking input, restoring off or on', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'long'))
  const conversationId = sesh.record(seshId)?.conversationId ?? 'missing'
  await sesh.enter('/stream 12 150')
  await sesh.waitForScreen(seshId, 'stream line 1')
  const hostPid = hostInfo(dirs)?.pid
  // A running sesh is reconnected to, not restored.
  await sesh.page.evaluate(() => window.sesh.settings.update({ restoreOnStart: false }))
  const resizesBefore = sesh.agentLog().filter(({ type }) => type === 'resize').length

  const next = await sesh.restart('quit')
  await expect(next.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
  await next.waitForScreen(seshId, 'stream line 12')
  // The agent is made to draw its screen again: one column narrower, then back to the window's width.
  await expect
    .poll(() => {
      const sizes = next
        .agentLog()
        .filter(({ type }) => type === 'resize')
        .slice(resizesBefore)
        .map(({ cols }) => cols as number)
      // The sizes seen are what a failure shows.
      return sizes.length >= 2 && sizes.at(-1) === (sizes.at(-2) ?? 0) + 1
        ? 'drawn again'
        : `sizes: ${sizes.join(', ')}`
    })
    .toBe('drawn again')
  const screen = await next.screenText(seshId)
  expect(screen).toContain('stream line 1\n')
  expect(screen).not.toContain('resumed')
  expect(hostInfo(dirs)?.pid).toBe(hostPid)

  await next.enter('still here')
  await next.waitForScreen(seshId, 'You said: still here')
  expect(
    next
      .agentLog()
      .filter(({ type }) => type === 'line')
      .map(({ text }) => text),
  ).toEqual(['/stream 12 150', 'still here'])
  expect(next.record(seshId)?.conversationId).toBe(conversationId)
})

test('closing a sesh stops it in the host, and only the other comes back', async ({ sesh, dirs }) => {
  const closing = await sesh.startSesh(folder(dirs, 'closing'))
  const staying = await sesh.startSesh(folder(dirs, 'staying'))
  await sesh.page.evaluate((id) => window.sesh.seshes.close(id), closing)
  await expect.poll(async () => (await hostTerminals(dirs)).map(({ tabId }) => tabId)).toEqual([staying])

  const next = await sesh.restart('quit')
  await expect(next.activeEntries()).toHaveCount(1)
  await expect(next.activeEntry(staying)).toHaveAttribute('data-state', 'running')
  await expect(next.seshEntry(closing)).toHaveAttribute('data-state', 'closed')
})

test('a host that stops shows its sesh stopped, and Try again resumes it', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'fragile'))
  await sesh.enter('remember this')
  await sesh.waitForScreen(seshId, 'You said: remember this')
  const conversationId = sesh.record(seshId)?.conversationId ?? 'missing'

  killHost(dirs)
  const note = sesh.restoredNote(seshId)
  await expect(note).toContainText('The sesh host stopped unexpectedly')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')

  await note.getByRole('button', { name: 'Try again' }).click()
  await sesh.waitForScreen(seshId, `resumed ${conversationId}`)
  await sesh.waitForScreen(seshId, 'earlier: remember this')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
})

test('a host from another version with nothing running is replaced without asking', async ({ dirs }) => {
  mkdirSync(dirs.userData, { recursive: true })
  const electron = path.join(
    ROOT,
    'node_modules',
    'electron',
    'dist',
    process.platform === 'win32' ? 'electron.exe' : 'electron',
  )
  const old = spawn(electron, [path.join(ROOT, 'out', 'main', 'host.js'), '--user-data', dirs.userData], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', SESH_HOST_PROTOCOL: '0' },
    stdio: 'ignore',
  })
  try {
    await expect.poll(() => hostInfo(dirs)?.pid).toBe(old.pid)
    expect(hostInfo(dirs)?.protocol).toBe(0)

    const sesh = await launchSesh(dirs)
    const seshId = await sesh.startSesh(folder(dirs, 'fresh'))
    await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
    expect(hostInfo(dirs)?.protocol).not.toBe(0)
    expect(hostInfo(dirs)?.pid).not.toBe(old.pid)
    await expect.poll(() => old.pid !== undefined && isRunning(old.pid)).toBe(false)
  } finally {
    old.kill()
  }
})
