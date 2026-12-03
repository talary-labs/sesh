import { describe, expect, it } from 'vitest'
import {
  isConversationTab,
  isMarkdownTab,
  markdownTabId,
  namedTabs,
  seshIdOfTab,
  tabWindowTitle,
  terminalTabId,
} from './tabs'

describe('tab ids', () => {
  it('gives the conversation the sesh id and a terminal its own', () => {
    const tabId = terminalTabId('abc', 2)
    expect(tabId).toBe('abc/t2')
    expect(seshIdOfTab(tabId)).toBe('abc')
    expect(seshIdOfTab('abc')).toBe('abc')
    expect(isConversationTab('abc')).toBe(true)
    expect(isConversationTab(tabId)).toBe(false)
  })

  it('names a terminal window after the terminal and the sesh', () => {
    const sesh = { folder: '/work/support', title: 'Refund' }
    expect(tabWindowTitle(sesh)).toBe('Refund · support')
    expect(tabWindowTitle(sesh, { label: 'Terminal 1' })).toBe('Terminal 1 · Refund · support')
    expect(tabWindowTitle(sesh, { label: 'plan.md' })).toBe('plan.md · Refund · support')
  })

  it('tells the kinds of tab apart', () => {
    const markdown = markdownTabId('abc', 3)
    expect(markdown).toBe('abc/m3')
    expect(seshIdOfTab(markdown)).toBe('abc')
    expect(isMarkdownTab(markdown)).toBe(true)
    expect(isConversationTab(markdown)).toBe(false)
    expect(isMarkdownTab('abc')).toBe(false)
  })

  it('lists terminals before Markdown files', () => {
    const tabs = namedTabs({
      terminals: [{ id: 'a/t1', number: 1, shell: 'sh', openedAt: 0 }],
      markdown: [{ id: 'a/m1', number: 1, path: '/w/plan.md', name: 'plan.md', openedAt: 0 }],
    })
    expect(tabs).toEqual([
      { id: 'a/t1', label: 'Terminal 1' },
      { id: 'a/m1', label: 'plan.md' },
    ])
  })
})
