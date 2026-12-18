import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  InvalidInputError,
  blankValues,
  bookmarkDraft,
  bookmarkRef,
  MAX_URL_LENGTH,
  listIndex,
  joinPlace,
  seshDrag,
  rowsOfShares,
  shares,
  splitLayout,
  listLayoutPatch,
  markdownPath,
  settingsPatch,
  suggestionAnswer,
  terminalSize,
  text,
  webUrl,
  zoomStep,
} from './validate'

describe('validate', () => {
  it('accepts strings and rejects anything else', () => {
    expect(text('abc', 'x')).toBe('abc')
    expect(() => text(3, 'x')).toThrow(InvalidInputError)
    expect(() => text('abcd', 'x', 3)).toThrow(InvalidInputError)
  })

  it('accepts typed web addresses up to the longest address', () => {
    expect(text('notion.so', 'text', MAX_URL_LENGTH)).toBe('notion.so')
    expect(() => text('x'.repeat(MAX_URL_LENGTH + 1), 'text', MAX_URL_LENGTH)).toThrow(InvalidInputError)
    expect(() => text(['notion.so'], 'text', MAX_URL_LENGTH)).toThrow(InvalidInputError)
  })

  it('accepts the full path of a Markdown file only', () => {
    const plan = path.resolve('/work/plan.md')
    expect(markdownPath(plan, 'filePath')).toBe(plan)
    const BS = String.fromCharCode(92)
    for (const bad of [
      'plan.md',
      path.resolve('/work/run.sh'),
      3,
      `${BS}${BS}host${BS}share${BS}plan.md`,
      '//host/share/plan.md',
      `${BS}${BS}.${BS}pipe${BS}plan.md`,
    ]) {
      expect(() => markdownPath(bad, 'filePath')).toThrow(InvalidInputError)
    }
  })

  it('accepts terminal sizes as whole numbers in range', () => {
    expect(terminalSize(80, 'cols')).toBe(80)
    for (const bad of [0, 1.5, -1, 5000, '80', Number.NaN]) expect(() => terminalSize(bad, 'cols')).toThrow()
  })

  it('accepts list places as whole numbers from 0', () => {
    expect(listIndex(0, 'toIndex')).toBe(0)
    expect(listIndex(12, 'toIndex')).toBe(12)
    for (const bad of [-1, 1.5, '2', Number.NaN, Infinity, null]) expect(() => listIndex(bad, 'toIndex')).toThrow()
  })

  it('accepts only the three zoom steps', () => {
    expect(zoomStep(1)).toBe(1)
    expect(zoomStep(0)).toBe(0)
    for (const bad of [2, '1', null]) expect(() => zoomStep(bad)).toThrow(InvalidInputError)
  })

  it('opens only web links', () => {
    expect(webUrl('https://example.com/a?b=c')).toBe('https://example.com/a?b=c')
    expect(webUrl('http://localhost:3000')).toBe('http://localhost:3000/')
    for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'not a url', 42]) {
      expect(() => webUrl(bad)).toThrow(InvalidInputError)
    }
  })

  it('accepts known settings with the right types only', () => {
    expect(settingsPatch({ fontSize: 16, fontFamily: 'Fira Code', agentPath: '' })).toEqual({
      fontSize: 16,
      fontFamily: 'Fira Code',
      agentPath: '',
    })
    expect(settingsPatch({ fontSize: 100 })).toEqual({ fontSize: 100 })
    expect(() => settingsPatch({ fontSize: Number.NaN })).toThrow(InvalidInputError)
    expect(() => settingsPatch({ fontSize: '16' })).toThrow(InvalidInputError)
    expect(() => settingsPatch({ theme: 'dark' })).toThrow(InvalidInputError)
    expect(settingsPatch({ stepBackOtherWebWindows: false })).toEqual({ stepBackOtherWebWindows: false })
    expect(() => settingsPatch({ stepBackOtherWebWindows: 'off' })).toThrow(InvalidInputError)
    expect(settingsPatch({ agentPages: 'never' })).toEqual({ agentPages: 'never' })
    expect(() => settingsPatch({ agentPages: 'sometimes' })).toThrow(InvalidInputError)
    expect(settingsPatch({ webBrowser: 'chrome' })).toEqual({ webBrowser: 'chrome' })
    expect(settingsPatch({ suggestBookmarks: false })).toEqual({ suggestBookmarks: false })
    expect(() => settingsPatch({ suggestBookmarks: 'no' })).toThrow(InvalidInputError)
    expect(suggestionAnswer('later')).toBe('later')
    expect(() => suggestionAnswer('maybe')).toThrow(InvalidInputError)
    expect(() => settingsPatch({ webBrowser: 'firefox' })).toThrow(InvalidInputError)
    expect(settingsPatch({ agentMarkdown: 'ask' })).toEqual({ agentMarkdown: 'ask' })
    expect(() => settingsPatch({ agentMarkdown: 'sometimes' })).toThrow(InvalidInputError)
    expect(() => settingsPatch(null)).toThrow(InvalidInputError)
  })

  it('accepts list layout changes of the right types only', () => {
    expect(listLayoutPatch({ width: 320, hidden: true, collapsedFolders: ['/work/a'] })).toEqual({
      width: 320,
      hidden: true,
      collapsedFolders: ['/work/a'],
    })
    expect(listLayoutPatch({ hiddenFolders: ['/work/a'], hiddenEntries: ['s1'] })).toEqual({
      hiddenFolders: ['/work/a'],
      hiddenEntries: ['s1'],
    })
    expect(listLayoutPatch({ hiddenExpanded: true, hiddenSize: 0.3 })).toEqual({
      hiddenExpanded: true,
      hiddenSize: 0.3,
    })
    expect(listLayoutPatch({ collapsed: true })).toEqual({ collapsed: true })
    expect(listLayoutPatch({})).toEqual({})
    const bads: unknown[] = [null, { width: '3' }, { hidden: 1 }, { collapsedFolders: [3] }, { hiddenFolders: 'a' }]
    bads.push(
      { other: 1 },
      { hiddenExpanded: 'yes' },
      { collapsed: 0 },
      { hiddenSize: '0.3' },
      { hiddenSize: Number.POSITIVE_INFINITY },
    )
    for (const bad of [...bads, { hiddenEntries: ['x'.repeat(101)] }]) {
      expect(() => listLayoutPatch(bad)).toThrow(InvalidInputError)
    }
    expect(listLayoutPatch({ width: '3', hidden: true, other: 1 }, false)).toEqual({ hidden: true })
  })

  it('accepts panel places of the right shape and makes them whole', () => {
    const panels = [
      { panels: ['folders', 'pinned', 'unknown'], shown: 'pinned', size: 3 },
      { panels: ['active'], size: 1 },
    ]
    expect(listLayoutPatch({ panels })).toEqual({
      panels: [
        { panels: ['folders', 'pinned'], shown: 'pinned', size: 0.75 },
        { panels: ['active'], shown: 'active', size: 0.25 },
      ],
    })
    const bads = [{ panels: 'active' }, { panels: [{ shown: 'active' }] }, { panels: [{ panels: [1] }] }]
    for (const bad of [...bads, { panels: Array.from({ length: 11 }, () => ({ panels: [] })) }]) {
      expect(() => listLayoutPatch(bad)).toThrow(InvalidInputError)
    }
  })
})

describe('split input', () => {
  it('takes the places a sesh can join at and the layouts, and nothing else', () => {
    expect(['before', 'after', 'bottom'].map(joinPlace)).toEqual(['before', 'after', 'bottom'])
    expect(['columns', 'tiled'].map(splitLayout)).toEqual(['columns', 'tiled'])
    for (const bad of ['left', '', 3, null]) expect(() => joinPlace(bad)).toThrow()
    for (const bad of ['grid', '', 3, null]) expect(() => splitLayout(bad)).toThrow()
  })

  it('takes a drag of an open sesh from Active or from a pane', () => {
    const open = (seshId: unknown): string => {
      if (seshId !== 'a') throw new Error('not open')
      return 'a'
    }
    expect(seshDrag({ seshId: 'a', from: 'active' }, open)).toEqual({ seshId: 'a', from: 'active' })
    expect(seshDrag({ seshId: 'a', from: 'pane', more: 1 }, open)).toEqual({ seshId: 'a', from: 'pane' })
    for (const bad of [{ seshId: 'a', from: 'tab' }, { seshId: 'b', from: 'active' }, 'a', null, 7]) {
      expect(() => seshDrag(bad, open)).toThrow()
    }
  })

  it('takes shares that are one to six positive numbers, in one or two rows', () => {
    expect(shares([0.5, 0.5], 'rowShares')).toEqual([0.5, 0.5])
    expect(rowsOfShares([[0.3, 0.7], [1]], 'columnShares')).toEqual([[0.3, 0.7], [1]])
    for (const bad of [[], [0.5, 0], [0.5, '0.5'], [1, 1, 1, 1, 1, 1, 1], [Number.NaN], 'x', null]) {
      expect(() => shares(bad, 'rowShares')).toThrow()
    }
    for (const bad of [[], [[1], [1], [1]], [[0.5, -1]], [0.5, 0.5], null]) {
      expect(() => rowsOfShares(bad, 'columnShares')).toThrow()
    }
  })
})

describe('bookmark input', () => {
  it('takes a draft, a reference and blank values of the right shape', () => {
    const draft = { name: 'A', address: 'https://e.com/', tags: ['x'], folders: ['/x'], pinned: true }
    expect(bookmarkDraft(draft)).toEqual(draft)
    expect(bookmarkDraft({ ...draft, id: '1' })).toMatchObject({ id: '1' })
    expect(bookmarkRef({ source: 'own', id: '1' })).toEqual({ source: 'own', id: '1' })
    expect(bookmarkRef({ source: 'folder', folder: '/r', name: 'B' })).toMatchObject({ source: 'folder' })
    expect(bookmarkRef({ source: 'favourite', address: 'https://e.com/', name: 'F' })).toMatchObject({
      source: 'favourite',
    })
    expect(blankValues({ ticket: '4521' })).toEqual({ ticket: '4521' })
  })

  it('refuses anything else', () => {
    expect(() => bookmarkDraft({ name: 'A', address: 1, tags: [], folders: [], pinned: false })).toThrow(
      InvalidInputError,
    )
    expect(() => bookmarkDraft({ name: 'A', address: 'x', tags: 'x', folders: [], pinned: false })).toThrow()
    expect(() => bookmarkRef({ source: 'web', id: '1' })).toThrow(InvalidInputError)
    expect(() => blankValues({ ticket: 1 })).toThrow(InvalidInputError)
    expect(() => blankValues(['x'])).toThrow(InvalidInputError)
  })
})
