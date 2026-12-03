import { describe, expect, it } from 'vitest'
import { webAddress } from './web-address'

describe('webAddress', () => {
  it('keeps https and http addresses', () => {
    expect(webAddress('https://dev.azure.com/org')).toBe('https://dev.azure.com/org')
    expect(webAddress('http://intranet.local/x?y=1')).toBe('http://intranet.local/x?y=1')
    expect(webAddress('  HTTPS://Miro.com  ')).toBe('https://miro.com/')
  })

  it('makes an address without its beginning secure', () => {
    expect(webAddress('notion.so')).toBe('https://notion.so/')
    expect(webAddress('localhost:3000/x')).toBe('https://localhost:3000/x')
    expect(webAddress('localhost')).toBe('https://localhost/')
    expect(webAddress('example.deskly.com/a/tickets/4821')).toBe('https://example.deskly.com/a/tickets/4821')
  })

  it('refuses other schemes', () => {
    expect(webAddress('file:///C:/Windows')).toBeUndefined()
    expect(webAddress('javascript:alert(1)')).toBeUndefined()
    expect(webAddress('edge://settings')).toBeUndefined()
    expect(webAddress('mailto:someone@example.com')).toBeUndefined()
  })

  it('refuses text that is not an address', () => {
    expect(webAddress('')).toBeUndefined()
    expect(webAddress('   ')).toBeUndefined()
    expect(webAddress('refund for ticket 4821')).toBeUndefined()
    expect(webAddress('notion so')).toBeUndefined()
    expect(webAddress('notion')).toBeUndefined()
  })
})
