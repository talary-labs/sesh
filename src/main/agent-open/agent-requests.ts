import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { AgentRequest, AgentRequestKind } from '../../shared/agent-requests'
import type { BrowserId } from '../../shared/browsers'

/**
 * What the agent and tools in seshes asked to open while the user's setting says to ask first, of every kind. Emits
 * 'changed' with all of them whenever they change.
 */
export class AgentRequests extends EventEmitter<{ changed: [requests: AgentRequest[]] }> {
  private requests: AgentRequest[] = []
  /** What each request someone waits on resolves with: whether the user said yes, or undefined when it went unanswered. */
  private readonly waiting = new Map<string, (accepted: boolean | undefined) => void>()

  list(): AgentRequest[] {
    return [...this.requests]
  }

  /**
   * Keeps a request, unless the sesh asked for the same already. `browser` is the one named for a page, `label` what
   * the request is called instead of its target, `outside` whether it opens outside sesh. Returns whether it was
   * kept as a new request.
   */
  add(
    seshId: string,
    kind: AgentRequestKind,
    target: string,
    extra: { browser?: BrowserId; label?: string; outside?: boolean } = {},
  ): boolean {
    const { browser, label, outside } = extra
    const same = (request: AgentRequest): boolean =>
      request.seshId === seshId && request.kind === kind && request.target === target && request.browser === browser
    if (this.requests.some(same)) return false
    this.requests = [
      ...this.requests,
      {
        id: randomUUID(),
        seshId,
        kind,
        target,
        ...(browser ? { browser } : {}),
        ...(label ? { label } : {}),
        ...(outside ? { outside } : {}),
      },
    ]
    this.emitChanged()
    return true
  }

  /**
   * Keeps a request and waits for the user: resolves to whether they said yes, or to undefined when they did not answer
   * within `timeoutMs` or the sesh closed. The request goes when it resolves.
   */
  ask(
    seshId: string,
    kind: AgentRequestKind,
    target: string,
    extra: { label?: string },
    timeoutMs: number,
  ): Promise<boolean | undefined> {
    const request: AgentRequest = {
      id: randomUUID(),
      seshId,
      kind,
      target,
      ...(extra.label ? { label: extra.label } : {}),
    }
    this.requests = [...this.requests, request]
    this.emitChanged()
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.take(request.id), timeoutMs)
      this.waiting.set(request.id, (accepted) => {
        clearTimeout(timer)
        resolve(accepted)
      })
    })
  }

  /**
   * Removes a request and returns it; undefined when there is no such request. Whoever waits on it learns whether the
   * user said yes (`accepted`), or that it went unanswered when that is not given.
   */
  take(requestId: string, accepted?: boolean): AgentRequest | undefined {
    const request = this.requests.find(({ id }) => id === requestId)
    if (!request) return undefined
    this.requests = this.requests.filter((r) => r !== request)
    this.settle(requestId, accepted)
    this.emitChanged()
    return request
  }

  /** Drops the requests of seshes that are no longer open. */
  keepOnly(openSeshIds: readonly string[]): void {
    const kept = this.requests.filter(({ seshId }) => openSeshIds.includes(seshId))
    if (kept.length === this.requests.length) return
    for (const { id } of this.requests) if (!kept.some((request) => request.id === id)) this.settle(id, undefined)
    this.requests = kept
    this.emitChanged()
  }

  private settle(requestId: string, accepted: boolean | undefined): void {
    this.waiting.get(requestId)?.(accepted)
    this.waiting.delete(requestId)
  }

  private emitChanged(): void {
    this.emit('changed', this.list())
  }
}
