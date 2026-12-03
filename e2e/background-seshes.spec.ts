import { chooseTrayItem, expect, fakeTray, folder, hostToasts, launchSesh, test, type FakeTray } from './harness'

/** The tray menu's entry for a sesh. */
function trayEntry(tray: FakeTray | undefined, seshId: string): string | undefined {
  return tray?.entries?.find((entry) => entry.seshId === seshId)?.label
}

test('the tray lists a running sesh with its memory, and stopping it there leaves it to resume', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'api'))
  await sesh.enter('/title Fix login')
  await expect.poll(() => fakeTray(dirs)?.tooltip).toMatch(/^sesh: 1 sesh running · \d+ MB$/)
  await expect.poll(() => trayEntry(fakeTray(dirs), seshId)).toMatch(/^ {2}Fix login · api · \d+ MB$/)
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('title', /Memory: \d+ MB/)

  await sesh.enter('/hook UserPromptSubmit')
  await expect.poll(() => trayEntry(fakeTray(dirs), seshId)).toMatch(/^● Fix login · api · working/)

  await chooseTrayItem(dirs, 'stop-sesh', seshId)
  const note = sesh.restoredNote(seshId)
  await expect(note).toContainText('This sesh was stopped')
  await note.getByRole('button', { name: 'Try again' }).click()
  await sesh.waitForScreen(seshId, 'resumed')
})

test('Quit from the tray stops the seshes and closes sesh, and they come back resumed', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'quit'))
  await sesh.enter('to resume')
  await sesh.waitForScreen(seshId, 'You said: to resume')
  const conversationId = sesh.record(seshId)?.conversationId ?? 'missing'
  const closed = sesh.app.waitForEvent('close')
  await chooseTrayItem(dirs, 'quit')
  await closed

  const next = await launchSesh(dirs)
  await expect(next.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
  await next.waitForScreen(seshId, `resumed ${conversationId}`)
  await expect(next.restoredNote(seshId)).toHaveCount(0)
})

test('a turn that finishes while sesh is closed is notified by the host, and listed once when sesh opens', async ({
  sesh,
  dirs,
}) => {
  // Another sesh is shown when sesh starts again, so the finished turn stays unseen.
  const other = await sesh.startSesh(folder(dirs, 'other'))
  const seshId = await sesh.startSesh(folder(dirs, 'away'))
  await sesh.enter('/hook UserPromptSubmit')
  await sesh.enter('/later 3000 /hook Stop {"last_assistant_message":"Finished while you were away"}')
  await sesh.waitForScreen(seshId, 'later /hook Stop')
  await sesh.activeEntry(other).click()
  await sesh.quit()

  await expect
    .poll(() => hostToasts(dirs).map(({ seshId: id, body }) => [id, body]))
    .toEqual([[seshId, 'Finished its turn in ' + folder(dirs, 'away') + '\nFinished while you were away']])
  await expect.poll(() => fakeTray(dirs)?.dot).toBe(true)

  const next = await launchSesh(dirs)
  await expect(next.activeEntry(seshId)).toHaveAttribute('data-activity', 'done')
  await expect
    .poll(() => next.page.evaluate(() => window.sesh.notifications.list()))
    .toEqual([expect.objectContaining({ seshId, preview: 'Finished while you were away', read: false })])
  expect(await next.page.evaluate(() => window.sesh.notifications.testShown())).toEqual([])
})
