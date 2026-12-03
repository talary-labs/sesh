import { describe, expect, it } from 'vitest'
import { isDevicePath, isReachableFor, isRemoteOrDevicePath, shareOf } from './remote-paths'

const BS = '\\'

describe('remote and device paths', () => {
  it('tells network and device paths from local ones', () => {
    for (const remote of ['//host/share/a.png', `${BS}${BS}host${BS}share${BS}a.png`, `/${BS}host/x`, `${BS}/host/x`]) {
      expect(isRemoteOrDevicePath(remote)).toBe(true)
    }
    for (const local of ['/w/a.png', `C:${BS}w${BS}a.png`, `${BS}w${BS}a.png`, 'a.png']) {
      expect(isRemoteOrDevicePath(local)).toBe(false)
    }
    expect(isDevicePath(`${BS}${BS}.${BS}pipe${BS}x.png`)).toBe(true)
    expect(isDevicePath(`${BS}${BS}?${BS}C:${BS}x.md`)).toBe(true)
    expect(isDevicePath('//host/share')).toBe(false)
  })

  it('names the share of a network path', () => {
    expect(shareOf(`${BS}${BS}Host${BS}Share${BS}docs${BS}a.md`)).toBe(`host${BS}share`)
    expect(shareOf('//host/share')).toBe(`host${BS}share`)
    expect(shareOf(`${BS}${BS}.${BS}pipe${BS}x`)).toBeUndefined()
    expect(shareOf('/w/a.md')).toBeUndefined()
  })

  it('reaches a network path only on the share of the sesh folder, and never a device', () => {
    const onShare = `${BS}${BS}host${BS}share${BS}work`
    expect(isReachableFor('/w/plan.md', '/w')).toBe(true)
    expect(isReachableFor(`${BS}${BS}host${BS}share${BS}work${BS}plan.md`, onShare)).toBe(true)
    expect(isReachableFor(`${BS}${BS}evil${BS}share${BS}plan.md`, onShare)).toBe(false)
    expect(isReachableFor(`${BS}${BS}host${BS}share${BS}plan.md`, 'C:/w')).toBe(false)
    expect(isReachableFor(`${BS}${BS}.${BS}pipe${BS}x.md`, `${BS}${BS}.${BS}pipe`)).toBe(false)
  })
})
