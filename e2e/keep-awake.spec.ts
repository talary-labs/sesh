import { expect, folder, hostKeepsAwake, test } from './harness'

test('a sesh chosen to keep the PC awake holds off sleep while it works, and the setting chooses every sesh', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const toggle = sesh.page.locator('[data-keep-awake]')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(toggle).toHaveAttribute('title', /Keep the PC awake while this sesh works/)

  // Not chosen: working does not keep the PC awake.
  await sesh.hook(a, 'UserPromptSubmit')
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'working')
  await toggle.click()
  // Clicking the switch took the keyboard; switching to the sesh gives it back to its conversation.
  await sesh.activeEntry(a).click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle).toHaveAttribute('title', /The PC stays awake while this sesh works/)
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(true)

  // A finished turn with a helper still running is still work; with nothing running it is not.
  const helper = { id: 'a1', type: 'subagent', status: 'running', description: 'Review' }
  await sesh.hook(a, 'Stop', { background_tasks: [helper] })
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', /background|done/)
  await sesh.hook(a, 'SubagentStop', { agent_id: 'a1' })
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(false)

  await sesh.hook(a, 'UserPromptSubmit')
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(true)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(false)

  // The setting keeps every working sesh awake, and the switch says so.
  await sesh.page.evaluate(() => window.sesh.settings.update({ keepAwake: true }))
  await expect(toggle).toHaveAttribute('data-keep-awake', 'all')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle).toHaveAttribute('title', /setting/)
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(true)
})
