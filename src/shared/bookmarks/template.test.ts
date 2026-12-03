import { describe, expect, it } from 'vitest'
import {
  fillTemplate,
  missingBlanks,
  parseTemplate,
  templateHost,
  templateMatches,
  templateText,
  withDefaults,
  type Template,
} from './template'

function parsed(address: string): Template {
  const result = parseTemplate(address)
  if ('problem' in result) throw new Error(result.problem)
  return result.template
}

function problem(address: string): string {
  const result = parseTemplate(address)
  if (!('problem' in result)) throw new Error(`expected a problem for ${address}`)
  return result.problem
}

describe('parseTemplate', () => {
  it('reads blanks and defaults in order, each once', () => {
    const template = parsed('https://dev.azure.com/{org=my-org}/{project}/_workitems/edit/{id}?x={id}')
    expect(template.blanks).toEqual([{ name: 'org', default: 'my-org' }, { name: 'project' }, { name: 'id' }])
    expect(templateText(template)).toBe('https://dev.azure.com/{org}/{project}/_workitems/edit/{id}?x={id}')
  })

  it('takes a plain address with no blanks', () => {
    expect(parsed('https://example.com/release').blanks).toEqual([])
  })

  it('reads {{ and }} as braces', () => {
    const template = parsed('https://example.com/a?q={{x}}&t={text}')
    expect(fillTemplate(template, { text: 'b' })).toBe('https://example.com/a?q={x}&t=b')
  })

  it('refuses blanks in the scheme, user, host or port', () => {
    for (const address of [
      'https://{tenant}.deskly.com/a',
      'https://example.{tld}/a',
      'https://example.com:{port}/a',
      'https://{user}@example.com/a',
      'https://example.com{path}',
      '{scheme}://example.com/a',
    ]) {
      expect(problem(address)).toMatch(/site name|web addresses/)
    }
  })

  it('refuses addresses that are not http or https, and broken braces', () => {
    expect(problem('file:///etc/{x}')).toMatch(/web addresses/)
    expect(problem('ftp://example.com/')).toMatch(/web addresses/)
    expect(problem('https://example.com/{a')).toMatch(/not closed/)
    expect(problem('https://example.com/a}')).toMatch(/no "\{"/)
    expect(problem('https://example.com/{1x}')).toMatch(/not a blank/)
    expect(problem('https://example.com/{a=1}/{a=2}')).toMatch(/two different defaults/)
  })

  it('allows a blank right after the host', () => {
    expect(parsed('https://example.com/{page}').blanks).toEqual([{ name: 'page' }])
  })
})

describe('fillTemplate', () => {
  const ticket = parsed('https://example.deskly.com/a/tickets/{ticket}')

  it('encodes values so they cannot leave their blank', () => {
    for (const value of ['../../admin?x=1', 'a/b', '%2F', '#top', 'https://evil.example/']) {
      const address = fillTemplate(ticket, { ticket: value })
      const url = new URL(address)
      expect(url.host).toBe('example.deskly.com')
      expect(url.pathname.split('/')).toHaveLength(4)
      expect(url.search).toBe('')
      expect(url.hash).toBe('')
      expect(decodeURIComponent(url.pathname.split('/')[3] ?? '')).toBe(value)
    }
    expect(templateHost(ticket)).toBe('example.deskly.com')
  })

  it('fills the same blank in every place', () => {
    expect(fillTemplate(parsed('https://e.com/{id}?again={id}'), { id: '7' })).toBe('https://e.com/7?again=7')
  })
})

describe('missingBlanks and withDefaults', () => {
  const work = parsed('https://dev.azure.com/{org=my-org}/{project}/_workitems/edit/{id}')

  it('takes defaults where no value is given', () => {
    expect(withDefaults(work, { id: '5', org: '' })).toEqual({ org: 'my-org', id: '5' })
    expect(missingBlanks(work, withDefaults(work, { id: '5' }))).toEqual(['project'])
  })
})

describe('templateMatches', () => {
  it('knows the pages a bookmark covers', () => {
    expect(
      templateMatches('https://example.deskly.com/a/tickets/{ticket}', 'https://example.deskly.com/a/tickets/4521'),
    ).toBe(true)
    expect(templateMatches('https://example.deskly.com/a/tickets/{ticket}', 'https://example.deskly.com/a/x')).toBe(
      false,
    )
    expect(
      templateMatches(
        'https://dev.azure.com/{org=o}/{p}/_workitems/edit/{id}',
        'https://dev.azure.com/o/p/_workitems/edit/5',
      ),
    ).toBe(true)
    expect(templateMatches('https://release.example.com/', 'https://release.example.com/')).toBe(true)
    expect(templateMatches('https://Example.COM/a', 'https://example.com/a')).toBe(true)
  })
})
