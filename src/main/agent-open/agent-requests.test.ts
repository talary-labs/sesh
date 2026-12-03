import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgentRequest } from '../../shared/agent-requests'
import { AgentRequests } from './agent-requests'

describe('AgentRequests', () => {
  it('keeps one request per sesh, kind and target until it is taken', () => {
    const requests = new AgentRequests()
    const changes: AgentRequest[][] = []
    requests.on('changed', (current) => changes.push(current))
    requests.add('a', 'page', 'https://example.com/')
    requests.add('a', 'page', 'https://example.com/')
    requests.add('a', 'markdown', '/w/plan.md')
    requests.add('b', 'markdown', '/w/plan.md')
    expect(changes).toHaveLength(3)
    const [first, second, third] = requests.list()
    expect(requests.take(first?.id ?? '')).toEqual(first)
    expect(requests.take('gone')).toBeUndefined()
    expect(requests.list()).toEqual([second, third])
    expect(changes.at(-1)).toEqual([second, third])
  })

  it('drops the requests of seshes that closed', () => {
    const requests = new AgentRequests()
    requests.add('a', 'page', 'https://example.com/')
    requests.add('b', 'markdown', '/w/plan.md')
    const changes: AgentRequest[][] = []
    requests.on('changed', (current) => changes.push(current))
    requests.keepOnly(['a', 'b'])
    expect(changes).toHaveLength(0)
    requests.keepOnly(['b'])
    expect(requests.list().map(({ seshId }) => seshId)).toEqual(['b'])
  })

  describe('asking and waiting', () => {
    afterEach(() => vi.useRealTimers())

    it('resolves to the answer, or to nothing when the time runs out or the sesh closes', async () => {
      vi.useFakeTimers()
      const requests = new AgentRequests()
      const told = requests.ask('a', 'this-page', 'https://x/', { label: 'X' }, 1000)
      const dismissed = requests.ask('a', 'this-page', 'https://y/', {}, 1000)
      const unanswered = requests.ask('a', 'this-page', 'https://z/', {}, 1000)
      const closed = requests.ask('b', 'this-page', 'https://w/', {}, 5000)
      const [x, y] = requests.list()
      expect(x).toMatchObject({ seshId: 'a', kind: 'this-page', target: 'https://x/', label: 'X' })
      requests.take(x?.id ?? '', true)
      requests.take(y?.id ?? '', false)
      await vi.advanceTimersByTimeAsync(1000)
      requests.keepOnly(['a'])
      expect(await Promise.all([told, dismissed, unanswered, closed])).toEqual([true, false, undefined, undefined])
      expect(requests.list()).toEqual([])
    })
  })
})
