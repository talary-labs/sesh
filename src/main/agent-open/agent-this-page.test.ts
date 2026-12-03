import { describe, expect, it } from 'vitest'
import type { AgentOpenChoice } from '../../shared/settings'
import type { PageInView } from '../web/web-windows'
import {
  AgentThisPage,
  DISMISSED_MESSAGE,
  NEVER_MESSAGE,
  NO_PAGES_MESSAGE,
  UNANSWERED_MESSAGE,
  describePage,
} from './agent-this-page'

const ticket: PageInView = { title: 'Ticket 4821', address: 'https://support.example.com/4821', current: true }

function handler(choice: AgentOpenChoice, page: PageInView | undefined, answer?: boolean) {
  const asked: unknown[][] = []
  const agentThisPage = new AgentThisPage({
    choice: () => choice,
    pageInView: () => page,
    requests: {
      ask: (...args) => {
        asked.push(args)
        return Promise.resolve(answer)
      },
    },
  })
  return { agentThisPage, asked }
}

describe('AgentThisPage', () => {
  it('tells the page at once when the setting is Always', async () => {
    const { agentThisPage, asked } = handler('always', ticket)
    expect(await agentThisPage.handle('a')).toEqual({ outcome: 'listed', message: describePage(ticket) })
    expect(asked).toEqual([])
  })

  it('asks the user first, naming the page, and tells it only when they agree', async () => {
    const yes = handler('ask', ticket, true)
    expect(await yes.agentThisPage.handle('a')).toEqual({ outcome: 'listed', message: describePage(ticket) })
    expect(yes.asked).toEqual([['a', 'this-page', ticket.address, { label: 'Ticket 4821' }, 120_000]])
    expect(await handler('ask', ticket, false).agentThisPage.handle('a')).toEqual({
      outcome: 'problem',
      message: DISMISSED_MESSAGE,
    })
    expect(await handler('ask', ticket, undefined).agentThisPage.handle('a')).toEqual({
      outcome: 'problem',
      message: UNANSWERED_MESSAGE,
    })
  })

  it('tells nothing with Never, and says when the sesh has no pages', async () => {
    const never = handler('never', ticket)
    expect(await never.agentThisPage.handle('a')).toEqual({ outcome: 'problem', message: NEVER_MESSAGE })
    expect(never.asked).toEqual([])
    expect(await handler('ask', undefined).agentThisPage.handle('a')).toEqual({
      outcome: 'listed',
      message: NO_PAGES_MESSAGE,
    })
  })

  it('says when the address is the one the window opened on', () => {
    expect(describePage(ticket)).toBe('Title: Ticket 4821\nAddress: https://support.example.com/4821')
    expect(describePage({ address: 'https://x/', current: false })).toMatch(
      /^Address: https:\/\/x\/\n.*may have moved on/,
    )
  })
})
