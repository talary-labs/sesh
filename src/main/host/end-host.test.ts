import { describe, expect, it } from 'vitest'
import { endHost } from './end-host'

function end(appMode: boolean, platform: NodeJS.Platform): string[] {
  const done: string[] = []
  endHost({
    appMode,
    platform,
    terminate: () => done.push('terminate'),
    exitApp: () => done.push('exitApp'),
    exit: () => done.push('exit') as never,
  })
  return done
}

describe('ending the host', () => {
  it('ends an app on Windows with no shutdown work, before anything else', () => {
    expect(end(true, 'win32')[0]).toBe('terminate')
  })

  it("uses Electron's exit for an app elsewhere", () => {
    expect(end(true, 'linux')).toEqual(['exitApp', 'exit'])
  })

  it('exits plainly in Node mode, on Windows too', () => {
    expect(end(false, 'win32')).toEqual(['exit'])
    expect(end(false, 'linux')).toEqual(['exit'])
  })
})
