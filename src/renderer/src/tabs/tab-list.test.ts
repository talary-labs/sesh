import { describe, expect, it } from 'vitest'
import type { Sesh } from '../../../shared/sesh'
import type { MarkdownTab, TerminalTab } from '../../../shared/tabs'
import type { WebWindow } from '../../../shared/web'
import { browserTabId, seshTabs, showsInSesh, webTabId } from './tab-list'

const sesh = { id: 's1', folder: 'C:/work' } as Sesh
const terminal = (number: number, openedAt = 0): TerminalTab => ({
  id: `s1/t${number}`,
  number,
  shell: 'PowerShell',
  openedAt,
})
const markdown = (number: number, name: string, openedAt = 0): MarkdownTab => ({
  id: `s1/m${number}`,
  number,
  path: `C:/work/${name}`,
  name,
  openedAt,
})
const web = (id: string, { seshId = 's1', title, openedAt = 0 }: Partial<WebWindow> = {}): WebWindow => ({
  id,
  seshId,
  address: `https://${id}.com/`,
  browser: 'edge',
  openedAt,
  ...(title ? { title } : {}),
})

const ids = (tabs: { id: string }[]): string[] => tabs.map(({ id }) => id)

describe('seshTabs', () => {
  it('lists only the conversation for a sesh with nothing else open', () => {
    expect(seshTabs({ sesh, terminals: [], markdown: [] }, [])).toEqual([
      { kind: 'conversation', id: 's1', label: 'Claude' },
    ])
  })

  it('lists the conversation, terminals, Markdown files and this sesh’s web windows', () => {
    const tabs = seshTabs({ sesh, terminals: [terminal(1)], markdown: [markdown(1, 'plan.md')] }, [
      web('notion', { title: 'Roadmap' }),
      web('miro', { seshId: 's2' }),
      web('jira'),
    ])
    expect(tabs.map(({ kind, label }) => `${kind}:${label}`)).toEqual([
      'conversation:Claude',
      'terminal:Terminal 1',
      'markdown:plan.md',
      'web:Roadmap',
      'web:https://jira.com/',
    ])
    expect(ids(tabs.filter(showsInSesh))).toEqual(['s1', 's1/t1', 's1/m1'])
  })

  it('orders the tabs after the conversation by when they opened, whatever their kind', () => {
    const tabs = seshTabs(
      { sesh, terminals: [terminal(1, 100), terminal(2, 400)], markdown: [markdown(1, 'plan.md', 300)] },
      [web('notion', { openedAt: 200 })],
    )
    expect(ids(tabs)).toEqual(['s1', 's1/t1', webTabId(web('notion')), 's1/m1', 's1/t2'])
  })

  it("lists each browser tab of a window the extension reports, in the browser's order, by title or address", () => {
    const tabbed: WebWindow = {
      ...web('miro', { openedAt: 1 }),
      tabs: [
        { id: 7, title: 'Board', address: 'https://miro.com/b', selected: true },
        { id: 3, title: '', address: 'https://notion.so/', selected: false },
      ],
    }
    const tabs = seshTabs({ sesh, terminals: [terminal(1, 2)], markdown: [] }, [tabbed, web('jira', { openedAt: 3 })])
    expect(tabs.map(({ id, label }) => [id, label])).toEqual([
      ['s1', 'Claude'],
      [browserTabId(tabbed, { id: 7 }), 'Board'],
      [browserTabId(tabbed, { id: 3 }), 'https://notion.so/'],
      ['s1/t1', 'Terminal 1'],
      [webTabId(web('jira')), 'https://jira.com/'],
    ])
    expect(browserTabId(tabbed, { id: 7 })).toBe('s1/wmiro/7')
    const emptied: WebWindow = { ...web('gone'), tabs: [] }
    expect(ids(seshTabs({ sesh, terminals: [], markdown: [] }, [emptied]))).toEqual(['s1'])
  })
})
