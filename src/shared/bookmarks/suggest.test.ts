import { describe, expect, it } from 'vitest'
import { applySuggestion, suggestBlanks } from './suggest'

describe('suggestBlanks', () => {
  it('offers a ticket number with the name of the path before it', () => {
    const address = 'https://example.deskly.com/a/tickets/4521'
    const [suggestion] = suggestBlanks(address)
    expect(suggestion).toMatchObject({ value: '4521', name: 'ticket' })
    if (!suggestion) return
    expect(applySuggestion(address, suggestion)).toBe('https://example.deskly.com/a/tickets/{ticket}')
  })

  it('skips action words such as edit', () => {
    const address = 'https://dev.azure.com/o/p/_workitems/edit/88213'
    expect(suggestBlanks(address)).toMatchObject([{ value: '88213', name: 'workitem' }])
  })

  it('offers query numbers by their parameter name', () => {
    const address = 'https://dev.azure.com/o/p/_build/results?buildId=123&view=logs'
    const suggestions = suggestBlanks(address)
    expect(suggestions).toMatchObject([{ value: '123', name: 'buildId' }])
    const [build] = suggestions
    if (!build) return
    expect(applySuggestion(address, build, 'run')).toBe(
      'https://dev.azure.com/o/p/_build/results?buildId={run}&view=logs',
    )
  })

  it('offers GUIDs and makes names unique', () => {
    const guid = '0b7a6f5e-1234-4abc-9def-0123456789ab'
    const suggestions = suggestBlanks(`https://e.com/items/${guid}/items/77`)
    expect(suggestions.map(({ value, name }) => [value, name])).toEqual([
      [guid, 'item'],
      ['77', 'item2'],
    ])
  })

  it('offers nothing for a fixed page or a broken address', () => {
    expect(suggestBlanks('https://example.com/release/dashboard')).toEqual([])
    expect(suggestBlanks('not an address')).toEqual([])
  })
})
