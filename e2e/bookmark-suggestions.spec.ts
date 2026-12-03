import { FAKE_AGENT, folder, launchSesh, test, expect, type SeshApp, START_MS } from './harness'

const ticket = (n: number): string => `https://example.deskly.com/a/tickets/${n}`

async function openPages(sesh: SeshApp, seshId: string, addresses: string[]): Promise<void> {
  for (const address of addresses) {
    await sesh.page.evaluate(([id, page]) => window.sesh.web.open(id ?? '', page ?? ''), [seshId, address])
  }
}

function offers(sesh: SeshApp) {
  return sesh.page.evaluate(() => window.sesh.bookmarkSuggestions.list())
}

function bar(sesh: SeshApp, seshId: string) {
  return sesh.page.locator(`section[data-sesh-id="${seshId}"]`).getByRole('region', { name: 'Bookmark suggestion' })
}

test('three tickets in a day are offered as a smart address, saved only from the form', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await openPages(sesh, seshId, [ticket(4521), ticket(4533)])
  expect(await offers(sesh)).toEqual([])
  await openPages(sesh, seshId, [ticket(4610)])
  const offer = bar(sesh, seshId)
  await expect(offer).toContainText(
    'You opened 3 pages like example.deskly.com/a/tickets/... today. Save as a smart address?',
  )
  await offer.getByRole('button', { name: 'Save as smart address...' }).click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await expect(form.getByLabel('Address')).toHaveValue('https://example.deskly.com/a/tickets/{ticket}')
  await expect(form.getByLabel('Name')).toHaveValue('Deskly ticket')
  expect(await sesh.page.evaluate(() => window.sesh.bookmarks.list())).toEqual([])
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toBeHidden()
  expect((await sesh.page.evaluate(() => window.sesh.bookmarks.list())).map(({ name }) => name)).toEqual([
    'Deskly ticket',
  ])

  // The bookmark covers ticket pages now, so they count no more.
  await openPages(sesh, seshId, [ticket(1001), ticket(1002), ticket(1003)])
  expect(await offers(sesh)).toEqual([])
})

test('pages the agent opens count, and only the owner sees the offer', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  for (const n of [11, 12, 13]) {
    const before = (await sesh.screenText(seshId)).length
    await sesh.enter(`/run sesh-open ${ticket(n)}`)
    await expect
      .poll(async () => (await sesh.screenText(seshId)).slice(before), { timeout: START_MS })
      .toMatch(/exit \d+/)
  }
  await expect(bar(sesh, seshId)).toBeVisible()
  expect(await sesh.page.evaluate(() => window.sesh.bookmarks.list())).toEqual([])
  const told = sesh.agentLog().filter(({ type, text }) => type === 'context' && text?.includes('smart address?'))
  expect(told).toEqual([])
})

test('the agent suggests a bookmark, the owner saves it from the form or says no, and a token is refused', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const agentRuns = async (command: string): Promise<string> => {
    const before = (await sesh.screenText(seshId)).length
    await sesh.enter(`/run ${command}`)
    await expect
      .poll(async () => (await sesh.screenText(seshId)).slice(before), { timeout: START_MS })
      .toMatch(/exit \d+/)
    return (await sesh.screenText(seshId)).slice(before)
  }
  const review = 'https://stg.example.com/bookings/{bookingId}/review'

  expect(await agentRuns(`sesh-open --suggest-bookmark "Booking review" '${review}'`)).toContain(
    'sesh shows "Booking review" to the user',
  )
  const offer = bar(sesh, seshId)
  await expect(offer).toContainText(`The agent suggests a smart address: Booking review, ${review}. Save it?`)
  expect(await sesh.page.evaluate(() => window.sesh.bookmarks.list())).toEqual([])
  await offer.getByRole('button', { name: 'Review and save...' }).click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await expect(form.getByLabel('Name')).toHaveValue('Booking review')
  await expect(form.getByLabel('Address')).toHaveValue(review)
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toBeHidden()
  expect(await sesh.page.evaluate(() => window.sesh.bookmarks.list())).toMatchObject([
    { name: 'Booking review', address: review },
  ])

  expect(await agentRuns(`sesh-open --suggest-bookmark "Same review" '${review}'`)).toContain(
    'the bookmark "Booking review" already opens this address',
  )
  expect(await agentRuns(`sesh-open --suggest-bookmark Leak 'https://stg.example.com/a?access_token=abc123'`)).toMatch(
    /Not suggested: .*token/,
  )
  await expect(offer).toBeHidden()

  await agentRuns(`sesh-open --suggest-bookmark Dashboard https://release.example.com/dashboard`)
  await offer.getByRole('button', { name: 'No', exact: true }).click()
  await expect(offer).toBeHidden()
  expect(await sesh.page.evaluate(() => window.sesh.bookmarks.list())).toHaveLength(1)
})

test('Not now hides the offer for the day, and a plain page three times offers a bookmark', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await openPages(sesh, seshId, [ticket(11), ticket(22), ticket(33)])
  await bar(sesh, seshId).getByRole('button', { name: 'Not now' }).click()
  await expect(bar(sesh, seshId)).toHaveCount(0)
  await openPages(sesh, seshId, [ticket(44), ticket(55), ticket(66)])
  expect(await offers(sesh)).toEqual([])

  const dashboard = 'https://release.example.com/dashboard'
  await openPages(sesh, seshId, [dashboard, dashboard, dashboard])
  await expect(bar(sesh, seshId)).toContainText(`You opened ${dashboard} 3 times today. Save it as a bookmark?`)
  await bar(sesh, seshId).getByRole('button', { name: 'Save as bookmark...' }).click()
  await expect(sesh.page.getByRole('dialog', { name: 'Add a bookmark' }).getByLabel('Address')).toHaveValue(dashboard)
})

test("Don't suggest this again lasts across a restart, and the setting turns offers off", async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const seshId = await sesh.startSesh(support)
  await openPages(sesh, seshId, [ticket(11), ticket(22), ticket(33)])
  await bar(sesh, seshId).getByRole('button', { name: "Don't suggest this again" }).click()
  await expect(bar(sesh, seshId)).toHaveCount(0)
  await sesh.quit()

  const again = await launchSesh(dirs, FAKE_AGENT)
  try {
    const next = await again.startSesh(folder(dirs, 'other'))
    await openPages(again, next, [ticket(101), ticket(102), ticket(103)])
    expect(await offers(again)).toEqual([])

    await again.page.getByRole('button', { name: 'Settings', exact: true }).click()
    const settings = again.page.getByRole('dialog', { name: 'Settings' })
    await settings.getByLabel('Suggest bookmarks').uncheck()
    await settings.getByRole('button', { name: 'Save' }).click()
    await openPages(again, next, ['https://miro.com/app/board/11/', 'https://miro.com/app/board/12/'])
    await openPages(again, next, ['https://miro.com/app/board/13/'])
    expect(await offers(again)).toEqual([])
  } finally {
    await again.kill()
  }
})

test('pages opened from a bookmark are not counted', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const saved = await sesh.page.evaluate(() =>
    window.sesh.bookmarks.save({
      name: 'Board',
      address: 'https://miro.com/app/board/{board}/',
      tags: [],
      folders: [],
      pinned: false,
    }),
  )
  if (saved.outcome !== 'saved') throw new Error(saved.message)
  for (const board of ['21', '22', '23']) {
    await sesh.page.evaluate(
      ([id, ref, value]) =>
        window.sesh.bookmarks.open(id ?? '', { source: 'own', id: ref ?? '' }, { board: value ?? '' }),
      [seshId, saved.bookmark.id, board],
    )
  }
  expect(await offers(sesh)).toEqual([])
})
