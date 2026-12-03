import { describe, expect, it } from 'vitest'
import { positionalValues, searchBookmarks, searchWords } from './search'
import type { BookmarkItem } from './types'

function item(name: string, more: Partial<BookmarkItem> = {}): BookmarkItem {
  return {
    ref: { source: 'own', id: name },
    name,
    address: `https://example.com/${encodeURIComponent(name)}`,
    tags: [],
    blanks: [],
    places: [],
    lastValues: {},
    openedAt: 0,
    ...more,
  }
}

const ticket = item('Deskly ticket', { blanks: [{ name: 'ticket' }], tags: ['support'] })
const release = item('Release dashboard')
const notion = item('Notion search', { blanks: [{ name: 'text' }] })
const work = item('ADO work item', {
  blanks: [{ name: 'org', default: 'my-org' }, { name: 'project' }, { name: 'id' }],
  tags: ['ado'],
  lastValues: { project: 'Support' },
})
const pipeline = item('ADO pipeline run', { blanks: [{ name: 'run' }], tags: ['ado'], places: ['support'] })
const all = [ticket, release, notion, work, pipeline]

const names = (query: string): string[] => searchBookmarks(query, all).map(({ item }) => item.name)

describe('searchWords', () => {
  it('splits on spaces and keeps quoted words together', () => {
    expect(searchWords(' notion  "release notes" x')).toEqual(['notion', 'release notes', 'x'])
  })
})

describe('searchBookmarks', () => {
  it('finds by name', () => {
    expect(names('release')[0]).toBe('Release dashboard')
  })

  it('fills a blank from the words after the name', () => {
    const [first] = searchBookmarks('ticket 4521', all)
    expect(first?.item.name).toBe('Deskly ticket')
    expect(first?.values).toEqual({ ticket: '4521' })
  })

  it('gives the last blank every word left', () => {
    expect(searchBookmarks('notion release notes', all)[0]?.values).toEqual({ text: 'release notes' })
  })

  it('fills blanks without a value first', () => {
    expect(searchBookmarks('work item 88213', all)[0]?.values).toEqual({ id: '88213' })
  })

  it('finds by tag and by place', () => {
    expect(names('ado').sort()).toEqual(['ADO pipeline run', 'ADO work item'])
    expect(names('support')).toContain('ADO pipeline run')
  })

  it('does not match left-over words on a bookmark without blanks', () => {
    expect(names('release 12')).toEqual([])
    expect(names('nothing')).toEqual([])
  })

  it('lists everything most recently opened first when there are no words', () => {
    const recent = searchBookmarks('', [release, { ...ticket, openedAt: 5 }]).map(({ item }) => item.name)
    expect(recent).toEqual(['Deskly ticket', 'Release dashboard'])
  })

  it('puts full matches before blank-filling ones', () => {
    const run = item('ticket 42 board')
    expect(searchBookmarks('ticket 42', [ticket, run]).map(({ item }) => item.name)).toEqual([
      'ticket 42 board',
      'Deskly ticket',
    ])
  })
})

describe('positionalValues', () => {
  const blanks = [{ name: 'org', default: 'o' }, { name: 'project' }, { name: 'id' }]

  it('fills blanks without a value first, then the others', () => {
    expect(positionalValues(blanks, new Set(['org']), ['p', '5'])).toEqual({ project: 'p', id: '5' })
    expect(positionalValues(blanks, new Set(['org']), ['p', '5', 'x'])).toEqual({ project: 'p', id: '5', org: 'x' })
  })

  it('refuses extra values unless the last blank takes them', () => {
    expect(positionalValues([{ name: 'a' }], new Set(), ['1', '2'])).toBeUndefined()
    expect(positionalValues([{ name: 'a' }], new Set(), ['1', '2'], true)).toEqual({ a: '1 2' })
  })
})
