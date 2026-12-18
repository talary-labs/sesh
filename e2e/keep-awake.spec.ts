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

test('a wait the agent declares keeps a chosen sesh awake and shows, until the agent or the user ends it', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const entry = sesh.activeEntry(a)
  await sesh.page.locator('[data-keep-awake]').click()
  await expect(sesh.page.locator('[data-keep-awake]')).toHaveAttribute('aria-pressed', 'true')

  // The agent is free with nothing running, so only the wait keeps the PC awake.
  const declared = await sesh.agentRuns(a, 'sesh-wait 90m "CI run on GitHub"')
  // After 22:30 the wait ends on the next day, and sesh then names the day too.
  expect(declared).toMatch(/waiting for CI run on GitHub until (\d+ \w+ )?\d\d:\d\d \(90 minutes from now\)/)
  expect(declared).toContain('The PC stays awake until then.')
  await expect(entry).toHaveAttribute('data-activity', 'background')
  await expect(entry).toHaveAttribute(
    'title',
    /Claude is free\. Waiting for CI run on GitHub until (\d+ \w+ )?\d\d:\d\d/,
  )
  await expect(entry.locator('[data-background-count]')).toHaveText('1')
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(true)

  const ended = await sesh.agentRuns(a, 'sesh-wait --done')
  expect(ended).toContain('The wait is over')
  await expect(entry).not.toHaveAttribute('data-activity')
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(false)

  // A wait longer than the setting allows is cut to it, and the user can end it from the background list.
  await sesh.page.evaluate(() => window.sesh.settings.update({ longestWait: '1h' }))
  expect(await sesh.agentRuns(a, 'sesh-wait 5h deploy')).toContain('cut to the longest a wait may last (1 hour)')
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(true)
  await entry.locator('[data-background-count]').hover()
  const line = sesh.page.locator('[data-background-list]:visible [data-background-wait]')
  await expect(line).toContainText(/Waiting for deploy until (\d+ \w+ )?\d\d:\d\d/)
  await line.locator('[data-end-wait]').click()
  await expect(entry).not.toHaveAttribute('data-activity')
  await expect.poll(() => hostKeepsAwake(dirs)).toBe(false)
})
