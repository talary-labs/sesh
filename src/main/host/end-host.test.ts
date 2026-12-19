import { describe, expect, it } from 'vitest'
import { endHost } from './end-host'

function end(appMode: boolean): string[] {
  const done: string[] = []
  endHost({
    appMode,
    terminate: () => done.push('terminate'),
    exitApp: () => done.push('exitApp'),
    exit: () => done.push('exit') as never,
  })
  return done
}

describe('ending the host', () => {
  it('ends an app with no shutdown work, before anything else', () => {
    expect(end(true)[0]).toBe('terminate')
  })

  it('exits plainly in Node mode', () => {
    expect(end(false)).toEqual(['exit'])
  })
})
