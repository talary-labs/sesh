import { describe, expect, it } from 'vitest'
import { draftFromPages, shapeLabel, shapeOf } from './shape'

const ticket = (n: number): string => `https://example.deskly.com/a/tickets/${n}`

describe('shapeOf', () => {
  it('sets the changing parts aside', () => {
    expect(shapeOf(ticket(4521))).toBe('example.deskly.com/a/tickets/*')
    expect(shapeOf(ticket(4533))).toBe(shapeOf(ticket(4521)))
    expect(shapeOf('https://dev.azure.com/o/p/_workitems/edit/88213')).toBe('dev.azure.com/o/p/_workitems/edit/*')
    expect(shapeOf('https://dev.azure.com/o/p/_build/results?view=logs&buildId=12')).toBe(
      'dev.azure.com/o/p/_build/results?buildId&view',
    )
    expect(shapeOf('https://e.com/a?b=1&a=2#x')).toBe(shapeOf('https://e.com/a?a=3&b=4#y'))
    expect(shapeOf('https://e.com/a')).not.toBe(shapeOf('https://e.com/b'))
    expect(shapeOf('https://e.com/a/12/')).toBe(shapeOf('https://e.com/a/34'))
    expect(shapeOf('file:///c:/x')).toBeUndefined()
  })

  it('reads as the site and path', () => {
    expect(shapeLabel('example.deskly.com/a/tickets/*')).toBe('example.deskly.com/a/tickets/...')
    expect(shapeLabel('dev.azure.com/o/p/_build/results?buildId&view')).toBe('dev.azure.com/o/p/_build/results')
  })
})

describe('draftFromPages', () => {
  it('makes a blank of what differs, named from the path', () => {
    expect(draftFromPages([ticket(4521), ticket(4533), ticket(4610)])).toEqual({
      name: 'Deskly ticket',
      address: 'https://example.deskly.com/a/tickets/{ticket}',
      tags: [],
      folders: [],
      pinned: false,
    })
  })

  it('makes a blank of a query value that differs, named after its parameter', () => {
    const pages = [1, 2, 3].map((n) => `https://dev.azure.com/o/p/_build/results?buildId=${n}&view=logs`)
    expect(draftFromPages(pages)?.address).toBe('https://dev.azure.com/o/p/_build/results?buildId={buildId}&view=logs')
  })

  it('keeps parts that look variable but were the same, and braces as they are', () => {
    const pages = ['https://e.com/team/77/item/1?q=%7Bx%7D', 'https://e.com/team/77/item/2?q=%7Bx%7D']
    expect(draftFromPages(pages)?.address).toBe('https://e.com/team/77/item/{item}?q=%7Bx%7D')
  })

  it('is a plain bookmark when the pages were the same', () => {
    expect(
      draftFromPages(['https://release.example.com/dashboard', 'https://release.example.com/dashboard']),
    ).toMatchObject({
      name: 'Example dashboard',
      address: 'https://release.example.com/dashboard',
    })
  })

  it('keeps a fragment every page had, and drops one that differed', () => {
    expect(draftFromPages(['https://e.com/x#notes', 'https://e.com/x#notes'])?.address).toBe('https://e.com/x#notes')
    expect(draftFromPages(['https://e.com/t/11#a', 'https://e.com/t/12#b'])?.address).toBe('https://e.com/t/{t}')
  })

  it('compares a parameter given twice by place', () => {
    const pages = ['https://e.com/s?tag=a&tag=x1', 'https://e.com/s?tag=a&tag=x2']
    expect(draftFromPages(pages)?.address).toBe('https://e.com/s?tag=a&tag={tag}')
  })
})
