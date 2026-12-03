import { appendFileSync } from 'node:fs'
import path from 'node:path'
import type { Locator } from '@playwright/test'
import { expect, folder, test, type SeshApp } from './harness'

/** The Claude tab of a sesh, in its tab row. */
function conversationTab(sesh: SeshApp, seshId: string) {
  return sesh.page.locator(`section[data-sesh-id="${seshId}"] [data-tab-id="${seshId}"] [role="tab"]`)
}

test('a sesh shows working, a question, and done until the user looks', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await sesh.activeEntry(a).click()
  await sesh.newTerminal()
  await conversationTab(sesh, a).click()

  await sesh.hook(a, 'UserPromptSubmit')
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'working')
  await expect(conversationTab(sesh, a)).toHaveAttribute('data-activity', 'working')
  await expect(sesh.activeEntry(a)).toHaveAttribute('title', /Claude is working/)
  // Its row in its folder group shows the same.
  await expect(sesh.seshEntry(a)).toHaveAttribute('data-activity', 'working')
  await expect(sesh.seshEntry(a)).toHaveAttribute('title', /Claude is working/)

  await sesh.hook(a, 'PreToolUse', { tool_name: 'AskUserQuestion' })
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'question')
  await expect(sesh.activeEntry(a)).toHaveAttribute('title', /waiting for your answer or permission/)
  await expect(conversationTab(sesh, a)).toHaveAttribute('title', /waiting for your answer or permission/)
  await sesh.hook(a, 'PostToolUse')
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'working')

  // The turn ends while the user looks at the other sesh.
  await sesh.activeEntry(b).click()
  const eventsFile = path.join(dirs.userData, 'seshes', a, 'conversation-events.jsonl')
  appendFileSync(eventsFile, JSON.stringify({ hook_event_name: 'Stop' }) + '\n')
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'done')
  await expect(sesh.seshEntry(a)).toHaveAttribute('data-activity', 'done')
  await expect(sesh.activeEntry(a)).toHaveAttribute('title', /finished its turn/)
  await expect(sesh.activeEntry(b)).not.toHaveAttribute('data-activity')

  await sesh.activeEntry(a).click()
  await expect(sesh.activeEntry(a)).not.toHaveAttribute('data-activity')
  await expect(conversationTab(sesh, a)).not.toHaveAttribute('data-activity')
})

test('interrupting stops working, and an ended conversation shows no activity', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.hook(a, 'UserPromptSubmit')
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'working')
  await sesh.page.keyboard.press('Escape')
  await expect(sesh.activeEntry(a)).not.toHaveAttribute('data-activity')

  await sesh.hook(a, 'Notification', { notification_type: 'permission_prompt', message: 'Claude needs permission' })
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-activity', 'question')
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(a)).toHaveAttribute('data-state', 'ended')
  await expect(sesh.activeEntry(a)).not.toHaveAttribute('data-activity')
})

/**
 * Looks at a sesh whose turn just ended. The turn shows done when the window was not in front as it ended, as can
 * happen while other tests run, and looking clears it.
 */
async function lookAtFinishedTurn(entry: Locator): Promise<void> {
  await expect(entry).toHaveAttribute('data-activity', /done|background/)
  if ((await entry.getAttribute('data-activity')) === 'done') await entry.click()
}

test('a free agent with background work shows it, counted and listed, until the work ends', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.enter('/background')
  await sesh.waitForScreen(a, 'background started')
  const tasks = [
    { id: 'a1', type: 'subagent', status: 'running', description: 'Review the diff' },
    { id: 't1', type: 'teammate', status: 'running', description: 'Build the host' },
    { id: 'b1', type: 'shell', status: 'running', description: 'Sleep', command: 'sleep 600' },
  ]
  const entry = sesh.activeEntry(a)
  const count = entry.locator('[data-background-count]')

  await sesh.hook(a, 'UserPromptSubmit')
  await sesh.hook(a, 'PreToolUse', {
    tool_name: 'Agent',
    tool_input: { description: 'Build the host', prompt: 'Build it', name: 'host', run_in_background: true },
  })
  await sesh.hook(a, 'Stop', { background_tasks: tasks })
  await lookAtFinishedTurn(entry)
  await expect(entry).toHaveAttribute('data-activity', 'background')
  await expect(sesh.seshEntry(a)).toHaveAttribute('data-activity', 'background')
  await expect(conversationTab(sesh, a)).toHaveAttribute('data-activity', 'background')
  await expect(count).toHaveText('3')
  await expect(entry).toHaveAttribute(
    'title',
    /Claude is free\. 2 helper agents and 1 background command are still running/,
  )
  await expect(conversationTab(sesh, a)).toHaveAttribute('title', /2 helper agents and 1 background command/)

  // Pointing at the mark lists each job; the same list describes the entry to screen readers.
  // The list is found through the entry, as a mark drawn again has a list of its own.
  const list = sesh.page.locator('[data-background-list]:visible')
  const describedBy = await entry.getAttribute('aria-describedby')
  await expect(sesh.page.locator(`[id="${describedBy}"]`)).toBeHidden()
  await entry.locator('[data-background-count]').hover()
  await expect(sesh.page.locator(`[id="${describedBy}"]`)).toBeVisible()
  await expect(list.locator('[data-background-item="a1"]')).toContainText('Review the diff')
  await expect(list.locator('[data-background-item="t1"]')).toContainText(/host\s*Build the host\s*\d+s/)
  await expect(list.locator('[data-background-shells]')).toContainText('1 shell')

  // Working shows over background work.
  await sesh.hook(a, 'UserPromptSubmit')
  await expect(entry).toHaveAttribute('data-activity', 'working')
  await sesh.hook(a, 'Stop', { background_tasks: tasks })
  await lookAtFinishedTurn(entry)
  await expect(count).toHaveText('3')

  // The shell ends, found by the next check, while the named helper goes idle.
  await sesh.enter('/background-end')
  await sesh.waitForScreen(a, 'background ended')
  await sesh.hook(a, 'TeammateIdle', { teammate_name: 'host', team_name: 'team' })
  // The mark was drawn again while working, so the pointer moves away and back.
  await sesh.page.mouse.move(0, 0)
  await entry.locator('[data-background-count]').hover()
  await expect(list.locator('[data-background-item="t1"]')).toContainText('idle')
  await expect(count).toHaveText('1')
  await expect(list.locator('[data-background-shells]')).toHaveCount(0)
  // The entry's own tooltip is put away while the list shows, so the pointer leaves first.
  await sesh.page.mouse.move(0, 0)
  await expect(list).toHaveCount(0)
  await expect(entry).toHaveAttribute('title', /Claude is free\. 1 helper agent is still running/)

  // Only an idle helper is left, which is not work running.
  await sesh.hook(a, 'SubagentStop', { agent_id: 'a1', agent_type: 'general-purpose' })
  await expect(entry).not.toHaveAttribute('data-activity')
  await expect(conversationTab(sesh, a)).not.toHaveAttribute('data-activity')
})
