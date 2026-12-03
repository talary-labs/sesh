import { describe, expect, it } from 'vitest'
import { isSecretValue, secretIn } from './secrets'

describe('secretIn', () => {
  it('passes ordinary addresses', () => {
    for (const address of [
      'https://example.deskly.com/a/tickets/4521',
      'https://dev.azure.com/my-org/Support/_workitems/edit/88213',
      'https://dev.azure.com/o/p/_build/results?buildId=123&view=logs',
      'https://www.notion.so/Release-notes-0f5c2c3a8e3b4f0e9b7d6a5c4b3a2f1e',
      'https://miro.com/app/board/uXjVN1a2b3c=/',
      'https://dev.azure.com/o/p/_git/repo/pullrequest/5?_a=files&path=/src',
      'https://portal.example.com/item/0b7a6f5e-1234-4abc-9def-0123456789ab',
      'https://example.com/search?q={text}',
    ]) {
      expect(secretIn(address), address).toBeUndefined()
    }
  })

  it('refuses tokens, keys, signatures and passwords in the query or fragment', () => {
    expect(secretIn('https://e.com/a?access_token=abc')).toMatch(/query value 'access_token'/)
    expect(secretIn('https://blob.core.windows.net/c/f?sv=2020&sig=abc%3D')).toMatch(/'sig'/)
    expect(secretIn('https://e.com/a?apiKey=1')).toMatch(/'apiKey'/)
    expect(secretIn('https://e.com/a?password=hunter2')).toMatch(/'password'/)
    expect(secretIn('https://e.com/cb#access_token=abc&state=x')).toMatch(/fragment value 'access_token'/)
    expect(secretIn('https://e.com/cb?code=xyz')).toMatch(/'code'/)
  })

  it('refuses a user name or password in the address', () => {
    expect(secretIn('https://me:pw@example.com/')).toMatch(/user name or password/)
  })

  it('refuses long random query values, and JWTs anywhere', () => {
    expect(secretIn('https://e.com/a?x=AbC123dEf456GhI789jKl012MnO345pQr678')).toMatch(/'x'/)
    expect(secretIn('https://e.com/share/eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl')).toMatch(/path/)
    expect(secretIn('https://github.com/o/r/commit/0123456789abcdef0123456789abcdef01234567')).toBeUndefined()
    expect(secretIn('https://e.com/a?t=eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl')).toMatch(/'t'/)
  })

  it('allows a blank where the secret would be', () => {
    expect(secretIn('https://e.com/a?access_token={token}')).toBeUndefined()
    expect(secretIn('https://blob.core.windows.net/c/f?sv=2020&sig={sig}')).toBeUndefined()
  })

  it('refuses a secret hidden in the default of a blank', () => {
    expect(secretIn('https://e.com/a?token={token=abc123}')).toMatch(/'token'/)
    expect(secretIn('https://e.com/a?x={x=AbC123dEf456GhI789jKl012MnO345pQr678}')).toMatch(/'x'/)
    expect(secretIn('https://e.com/share/{t=eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl}')).toMatch(/path/)
    expect(secretIn('https://dev.azure.com/{org=my-org}/{project}/_workitems/edit/{id}')).toBeUndefined()
  })

  it('names blank values not to remember', () => {
    expect(isSecretValue('token', 'x')).toBe(true)
    expect(isSecretValue('ticket', 'AbC123dEf456GhI789jKl012MnO345pQr678')).toBe(true)
    expect(isSecretValue('ticket', '4521')).toBe(false)
  })
})
