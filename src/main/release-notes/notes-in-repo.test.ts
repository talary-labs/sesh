import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  NOTE_TYPES,
  allEntries,
  compareVersions,
  parseNotesIndex,
  parseNotesReadme,
  picturePath,
} from '../../shared/release-notes'

const notes = path.join(__dirname, '../../../docs/release-notes')

describe('the release notes in this repo', () => {
  const index = parseNotesIndex(JSON.parse(readFileSync(path.join(notes, 'index.json'), 'utf8')))

  it('has an index file that lists exactly what the index page for people lists', () => {
    expect(index).toEqual(parseNotesReadme(readFileSync(path.join(notes, 'README.md'), 'utf8')))
  })

  it('gives every entry one of the three types, in both indexes, so none is left out for its type', () => {
    const raw = JSON.parse(readFileSync(path.join(notes, 'index.json'), 'utf8')) as {
      releases: { features: { type?: string }[] }[]
    }
    const listed = raw.releases.flatMap(({ features }) => features)
    expect(listed.map(({ type }) => type).filter((type) => !NOTE_TYPES.some((known) => known === type))).toEqual([])
    expect(allEntries(index ?? [])).toHaveLength(listed.length)
    // Every list item below a release of the index page for people is an entry too.
    const readme = readFileSync(path.join(notes, 'README.md'), 'utf8')
    const items = readme.slice(readme.indexOf('\n## ')).match(/^- /gm) ?? []
    expect(allEntries(parseNotesReadme(readme))).toHaveLength(items.length)
  })

  it('lists releases newest first', () => {
    const versions = (index ?? []).map(({ version }) => version)
    expect(versions).toEqual([...versions].sort((a, b) => compareVersions(b, a)))
    expect(versions.length).toBeGreaterThan(0)
  })

  it('has every page the index lists, and every picture a page shows, as a PNG sesh may load', () => {
    for (const entry of allEntries(index ?? [])) {
      const page = path.join(notes, entry.version, entry.file)
      expect(existsSync(page), `${entry.version}/${entry.file}`).toBe(true)
      const sources = [...readFileSync(page, 'utf8').matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((match) => match[1] ?? '')
      for (const source of sources) {
        const relative = picturePath(entry.version, source)
        expect(relative, `${entry.file} shows ${source}`).toBeDefined()
        const bytes = readFileSync(path.join(notes, relative ?? ''))
        expect(bytes.subarray(1, 4).toString('latin1'), source).toBe('PNG')
      }
    }
  })

  it('has no note of a release newer than the one this code ships in', () => {
    const ships = shippingRelease()
    // With no git, or with part of the history only, the release cannot be told; the merge checks it by hand.
    if (ships === undefined) return
    const newest = (index ?? [])[0]?.version ?? '0.0.0'
    expect(
      compareVersions(newest, ships),
      `the newest note is of ${newest}, but this code ships as ${ships}: rename the note's folder`,
    ).toBeLessThanOrEqual(0)
  })
})

/**
 * The release this code ships in: on `main` the number of its commits, and on a branch one more than `main` has, as a
 * change is merged as one commit. Undefined when git cannot say.
 */
function shippingRelease(): string | undefined {
  const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd: notes, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  try {
    if (git('rev-parse', '--is-shallow-repository') !== 'false') return undefined
    const base = ['main', 'origin/main'].find((ref) => {
      try {
        git('rev-parse', '--verify', '--quiet', ref)
        return true
      } catch {
        return false
      }
    })
    if (!base) return undefined
    // The whole of this code is on main already when the two have the same commits from their common one on.
    const onMain = git('rev-list', '--count', `${base}..HEAD`) === '0'
    const commits = Number(git('rev-list', '--count', onMain ? 'HEAD' : base)) + (onMain ? 0 : 1)
    const line = (JSON.parse(readFileSync(path.join(notes, '../../package.json'), 'utf8')) as { version: string })
      .version
    return `${line.split('.').slice(0, 2).join('.')}.${commits}`
  } catch {
    return undefined
  }
}
