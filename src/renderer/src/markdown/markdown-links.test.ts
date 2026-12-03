import { describe, expect, it } from 'vitest'
import { folderOf, headingSlug, linkTarget, linkTooltip, localPath, safeUrl } from './markdown-links'

describe('Markdown links', () => {
  it('keeps web addresses, headings and paths, and empties every other scheme', () => {
    for (const kept of ['https://example.com/', 'http://a.b', '#plan', 'notes/a.md', 'C:\\work\\a.png', '/w/a.md']) {
      expect(safeUrl(kept)).toBe(kept)
    }
    for (const dropped of [
      'javascript:alert(1)',
      'JAVASCRIPT:x',
      'file:///etc/passwd',
      'data:text/html,x',
      'vbscript:x',
    ]) {
      expect(safeUrl(dropped)).toBe('')
    }
  })

  it('tells web pages, headings, Markdown files, other files and nothing apart', () => {
    expect(linkTarget('https://dev.azure.com/pr/1', '/w')).toEqual({ kind: 'web', url: 'https://dev.azure.com/pr/1' })
    expect(linkTarget('#Next-Steps', '/w')).toEqual({ kind: 'heading', slug: 'next-steps' })
    expect(linkTarget('notes/design.md#part', '/w/docs')).toEqual({ kind: 'markdown', path: '/w/docs/notes/design.md' })
    expect(linkTarget('run.sh', 'C:\\w')).toEqual({ kind: 'local', path: 'C:\\w\\run.sh' })
    expect(linkTarget('mailto:a@b.c', '/w')).toEqual({ kind: 'none' })
    expect(linkTarget('', '/w')).toEqual({ kind: 'none' })
    expect(linkTarget(undefined, '/w')).toEqual({ kind: 'none' })
  })

  it('follows nothing on another computer, as a link or a picture', () => {
    const BS = String.fromCharCode(92)
    for (const remote of [
      '//host/share/a.png',
      `${BS}${BS}host${BS}share${BS}a.md`,
      `${BS}${BS}.${BS}pipe${BS}x.png`,
      `/${BS}host/x.md`,
      `${BS}/host/x.md`,
      '%5C%5Chost%5Cshare%5Ca.png',
    ]) {
      expect(linkTarget(remote, '/w')).toEqual({ kind: 'none' })
      expect(safeUrl(remote)).toBe('')
    }
  })

  it('takes full paths as they are and decodes spaces', () => {
    expect(localPath('C:\\notes\\a.md', '/w')).toBe('C:\\notes\\a.md')
    expect(localPath('/notes/a.md', 'C:\\w')).toBe('/notes/a.md')
    expect(localPath('my%20notes.md', 'C:\\w\\')).toBe('C:\\w\\my notes.md')
    expect(folderOf('C:\\w\\plan.md')).toBe('C:\\w')
    expect(folderOf('/w/plan.md')).toBe('/w')
  })

  it('says in its tooltip what following a link does', () => {
    expect(linkTooltip({ kind: 'web', url: 'https://a.b/' })).toBe('Open https://a.b/ in a web window of this sesh')
    expect(linkTooltip({ kind: 'markdown', path: '/w/a.md' })).toBe('Show /w/a.md as a Markdown tab of this sesh')
    expect(linkTooltip({ kind: 'heading', slug: 'x' })).toBe('Go to this heading')
    expect(linkTooltip({ kind: 'local', path: '/w/run.sh' })).toBe(
      'sesh opens only web pages and Markdown files from here',
    )
    expect(linkTooltip({ kind: 'none' })).toBe('sesh opens only web pages and Markdown files from here')
  })

  it('makes heading anchors as GitHub does', () => {
    expect(headingSlug('Next Steps!')).toBe('next-steps')
    expect(headingSlug(' 2. What we do (now) ')).toBe('2-what-we-do-now')
    expect(headingSlug('Café_plan-B')).toBe('café_plan-b')
  })
})
