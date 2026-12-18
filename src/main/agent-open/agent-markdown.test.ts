import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AgentOpenChoice } from '../../shared/settings'
import type { MarkdownTab } from '../../shared/tabs'
import { AgentMarkdown } from './agent-markdown'
import { AgentRequests } from './agent-requests'
import { NOT_MARKDOWN_MESSAGE } from '../../shared/markdown'

const plan = path.resolve('/work/plan.md')

function setup(choice: AgentOpenChoice = 'always') {
  const settings = { choice }
  const tabs: MarkdownTab[] = []
  const shown: string[] = []
  const outside: string[] = []
  const requests = new AgentRequests()
  const open = new Set(['a', 'b'])
  const checked: string[] = []
  const quiet = { on: false }
  const noted: string[] = []
  const markdown = new AgentMarkdown({
    choice: () => settings.choice,
    seshes: {
      isOpen: (seshId) => open.has(seshId),
      folderOf: (seshId) => (open.has(seshId) ? path.resolve('/work') : undefined),
      findMarkdown: (seshId, filePath) => tabs.find(({ id, path: p }) => id.startsWith(seshId) && p === filePath),
      openMarkdown: (seshId, filePath, options) => {
        const tabId = `${seshId}/m${tabs.length + 1}`
        tabs.push({ id: tabId, number: tabs.length + 1, path: filePath, name: path.basename(filePath), openedAt: 0 })
        if (options?.show !== false) shown.push(tabId)
        return tabId
      },
      showTab: (tabId) => shown.push(tabId),
    },
    isFile: (filePath) => {
      checked.push(filePath)
      return Promise.resolve(filePath === plan)
    },
    openOutside: (filePath) => {
      outside.push(filePath)
      return Promise.resolve()
    },
    requests,
    doNotDisturb: () => quiet.on,
    noted: (seshId, kind, filePath) => noted.push(`${seshId} ${kind} ${filePath}`),
  })
  return { quiet, noted, markdown, settings, tabs, shown, outside, requests, open, checked }
}

describe('AgentMarkdown', () => {
  it('opens a Markdown file as a tab of the sesh by default, and shows the tab when it is open already', async () => {
    const { markdown, tabs, shown } = setup()
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'opened' })
    expect(tabs.map(({ id }) => id)).toEqual(['a/m1'])
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'already-open' })
    expect(tabs).toHaveLength(1)
    expect(shown).toEqual(['a/m1', 'a/m1'])
  })

  it('opens the file with its program with Never', async () => {
    const { markdown, tabs, outside } = setup('never')
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'opened-outside' })
    expect(outside).toEqual([plan])
    expect(tabs).toEqual([])
  })

  it('with Ask first, keeps a request and opens the tab once the user agrees', async () => {
    const { markdown, tabs, requests } = setup('ask')
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'asked' })
    expect(tabs).toEqual([])
    expect(requests.list()).toMatchObject([{ seshId: 'a', kind: 'markdown', target: plan }])
    expect(await markdown.accept({ id: 'r', seshId: 'a', kind: 'markdown', target: plan })).toBeUndefined()
    expect(tabs.map(({ id }) => id)).toEqual(['a/m1'])
  })

  it('refuses what is not an existing Markdown file, and answers not open for a closed sesh', async () => {
    const { markdown, open } = setup()
    expect(await markdown.handle('a', 'plan.md')).toMatchObject({ outcome: 'problem' })
    expect(await markdown.handle('a', path.resolve('/work/run.sh'))).toEqual({
      outcome: 'problem',
      message: NOT_MARKDOWN_MESSAGE,
    })
    const gone = path.resolve('/work/gone.md')
    expect(await markdown.handle('a', gone)).toEqual({ outcome: 'problem', message: `${gone} was not found.` })
    open.delete('a')
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'not-open' })
    expect(await markdown.accept({ id: 'r', seshId: 'a', kind: 'markdown', target: plan })).toBe(
      'The sesh is no longer open.',
    )
  })

  it.skipIf(process.platform !== 'win32')(
    'refuses a device, and a network share other than the sesh folder, without looking at them',
    async () => {
      const { markdown, checked } = setup()
      const BS = String.fromCharCode(92)
      for (const target of [`${BS}${BS}host${BS}share${BS}plan.md`, `${BS}${BS}.${BS}pipe${BS}plan.md`]) {
        expect(await markdown.handle('a', target)).toMatchObject({ outcome: 'problem' })
      }
      expect(checked).toEqual([])
    },
  )

  it('reads the setting for every file', async () => {
    const fixture = setup('ask')
    await fixture.markdown.handle('a', plan)
    fixture.settings.choice = 'never'
    expect(await fixture.markdown.handle('a', plan)).toMatchObject({ outcome: 'opened-outside' })
  })
})

describe('Markdown files during Do not disturb', () => {
  it('opens a file as a tab without showing it, and leaves one that is open as it is', async () => {
    const { markdown, quiet, tabs, shown, noted } = setup()
    quiet.on = true
    const answer = await markdown.handle('a', plan)
    expect(answer.outcome).toBe('opened')
    expect(answer.message).toContain('in the background')
    expect(tabs.map(({ id }) => id)).toEqual(['a/m1'])
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'already-open' })
    expect(shown).toEqual([])
    expect(noted).toEqual([`a opened ${plan}`])
  })

  it('holds a file that would open outside sesh, and opens it outside once the user says yes', async () => {
    const { markdown, quiet, requests, outside, noted, tabs } = setup('never')
    quiet.on = true
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'asked' })
    expect(outside).toEqual([])
    expect(noted).toEqual([`a held ${plan}`])
    const [request] = requests.list()
    if (!request) throw new Error('no request')
    expect(await markdown.accept(request)).toBeUndefined()
    expect(outside).toEqual([plan])
    expect(tabs).toEqual([])
  })

  it('holds a file for a sesh that is not open in sesh, where it would open outside in front', async () => {
    const { markdown, quiet, requests, outside, noted, open } = setup()
    open.delete('a')
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'not-open' })
    quiet.on = true
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'asked' })
    expect(outside).toEqual([])
    expect(noted).toEqual([`a held ${plan}`])
    expect(requests.list()).toMatchObject([{ seshId: 'a', kind: 'markdown', target: plan, outside: true }])
  })

  it('notes a file that waits with Ask first', async () => {
    const { markdown, quiet, noted } = setup('ask')
    quiet.on = true
    expect(await markdown.handle('a', plan)).toMatchObject({ outcome: 'asked' })
    expect(noted).toEqual([`a held ${plan}`])
  })
})
