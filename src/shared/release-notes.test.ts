import { describe, expect, it } from 'vitest'
import {
  NOTES_RAW_BASE,
  allEntries,
  compareVersions,
  firstToShow,
  isNotesPath,
  noteKey,
  notePictureUrl,
  notesUrl,
  parseNotesIndex,
  parseNotesReadme,
  picturePath,
  releasesFor,
  shipsIn,
  type NoteRelease,
} from './release-notes'

const release = (version: string, ...files: string[]): NoteRelease => ({
  version,
  features: files.map((file) => ({
    version,
    type: 'Feature' as const,
    title: file,
    file: `${file}.md`,
    summary: `About ${file}`,
  })),
})

describe('the paths and addresses of the notes', () => {
  it('takes the index, a page and a picture of a page', () => {
    for (const good of [
      'index.json',
      '1.0.30/split-view.md',
      '1.0.30/images/split-view/two-columns.png',
      '12.4.1033/a.md',
    ]) {
      expect(isNotesPath(good)).toBe(true)
    }
  })

  it('refuses anything else, such as a way out of the notes folder or another kind of file', () => {
    for (const bad of [
      '',
      'README.md',
      '../index.json',
      '1.0.30/../../secret.md',
      '1.0.30/split-view.html',
      '1.0.30/images/split-view/two-columns.svg',
      '1.0.30/images/two-columns.png',
      '1.0.30//split-view.md',
      '1.0.30/Split-View.md',
      '1.0.30/split view.md',
      'https://example.com/index.json',
      '/1.0.30/split-view.md',
      '1.0.30\\\\split-view.md',
      '1.0/split-view.md',
      `1.0.30/${'a'.repeat(300)}.md`,
    ]) {
      expect(isNotesPath(bad)).toBe(false)
    }
  })

  it('refuses the names Windows keeps for devices, in any case and with any extension', () => {
    for (const bad of [
      '1.0.30/con.md',
      '1.0.30/nul.md',
      '1.0.30/com1.md',
      '1.0.30/lpt9.md',
      '1.0.30/images/aux/a.png',
      '1.0.30/images/a/prn.png',
      '1.0.30/CON.md',
    ]) {
      expect(isNotesPath(bad)).toBe(false)
    }
    // A name that only starts like one is fine.
    expect(isNotesPath('1.0.30/console.md')).toBe(true)
    expect(isNotesPath('1.0.30/images/com10/nul-check.png')).toBe(true)
  })

  it('builds addresses only below the notes of the public repo', () => {
    expect(notesUrl('1.0.30/split-view.md')).toBe(`${NOTES_RAW_BASE}1.0.30/split-view.md`)
    expect(NOTES_RAW_BASE).toBe('https://raw.githubusercontent.com/talary-labs/sesh/main/docs/release-notes/')
    expect(notesUrl('../../README.md')).toBeUndefined()
    expect(notesUrl('https://example.com/x.md')).toBeUndefined()
  })

  it('finds a page’s own pictures, and no other picture', () => {
    expect(picturePath('1.0.30', 'images/split-view/maximised.png')).toBe('1.0.30/images/split-view/maximised.png')
    for (const bad of [
      'https://example.com/a.png',
      '../1.0.31/images/a/b.png',
      'images/a/b.jpg',
      'images/b.png',
      '/images/a/b.png',
      'data:image/png;base64,AAAA',
    ]) {
      expect(picturePath('1.0.30', bad)).toBeUndefined()
    }
    expect(picturePath('not-a-version', 'images/a/b.png')).toBeUndefined()
    expect(notePictureUrl('1.0.30', 'images/a/b.png')).toBe('sesh-notes://picture/?v=1.0.30&src=images%2Fa%2Fb.png')
  })
})

describe('which releases the installed sesh has', () => {
  it('compares versions by their numbers, not as text', () => {
    expect(compareVersions('1.0.9', '1.0.10')).toBeLessThan(0)
    expect(compareVersions('1.1.0', '1.0.99')).toBeGreaterThan(0)
    expect(compareVersions('1.0.30', '1.0.30')).toBe(0)
  })

  it('has a release that is not newer than itself', () => {
    expect(shipsIn('1.0.30', '1.0.31')).toBe(true)
    expect(shipsIn('1.0.31', '1.0.31')).toBe(true)
    expect(shipsIn('1.0.32', '1.0.31')).toBe(false)
    expect(shipsIn('1.1.2', '1.0.31')).toBe(false)
  })

  it('has everything of its first two numbers when it is a build with no release number', () => {
    expect(shipsIn('1.0.500', '1.0.0')).toBe(true)
    expect(shipsIn('0.9.7', '1.0.0')).toBe(true)
    expect(shipsIn('1.1.1', '1.0.0')).toBe(false)
    expect(shipsIn('2.0.1', '1.0.0')).toBe(false)
  })

  it('has nothing when a version cannot be read', () => {
    expect(shipsIn('1.0.30', 'dev')).toBe(false)
    expect(shipsIn('latest', '1.0.30')).toBe(false)
  })

  it('lists the releases it has, newest first, and none it does not have yet', () => {
    const all = [release('1.0.25', 'a'), release('1.0.32', 'd'), release('1.0.30', 'b', 'c'), release('1.0.29')]
    expect(releasesFor(all, '1.0.30').map(({ version }) => version)).toEqual(['1.0.30', '1.0.25'])
    expect(releasesFor(all, '1.0.0').map(({ version }) => version)).toEqual(['1.0.32', '1.0.30', '1.0.25'])
    expect(releasesFor(all, '1.0.24')).toEqual([])
  })
})

describe('which feature the dialog opens on', () => {
  const releases = [release('1.0.32', 'd'), release('1.0.30', 'b', 'c'), release('1.0.25', 'a')]

  it('goes through the features newest release first', () => {
    expect(allEntries(releases).map(({ file }) => file)).toEqual(['d.md', 'b.md', 'c.md', 'a.md'])
  })

  it('opens on the newest feature not seen yet', () => {
    expect(firstToShow(releases, [])?.file).toBe('d.md')
    expect(firstToShow(releases, ['1.0.32/d.md'])?.file).toBe('b.md')
    expect(firstToShow(releases, ['1.0.32/d.md', '1.0.30/b.md', '1.0.25/a.md'])?.file).toBe('c.md')
  })

  it('opens on the newest feature when all were seen, and on none when there is none', () => {
    expect(firstToShow(releases, allEntries(releases).map(noteKey))?.file).toBe('d.md')
    expect(firstToShow([], [])).toBeUndefined()
  })
})

describe('the index', () => {
  const feature = { type: 'Feature', title: 'Split view', file: 'split-view.md', summary: 'Seshes side by side.' }

  it('reads releases and their features, with the mark of one that changed something', () => {
    const parsed = parseNotesIndex({
      releases: [{ version: '1.0.30', features: [feature, { ...feature, file: 'other.md', changed: 'changed' }] }],
    })
    expect(parsed).toEqual([
      {
        version: '1.0.30',
        features: [
          { version: '1.0.30', ...feature },
          { version: '1.0.30', ...feature, file: 'other.md', changed: 'changed' },
        ],
      },
    ])
  })

  it('takes a release or a page that is listed twice only once', () => {
    const parsed = parseNotesIndex({
      releases: [
        { version: '1.0.30', features: [feature, { ...feature, title: 'Again' }] },
        { version: '1.0.30', features: [{ ...feature, file: 'other.md' }] },
      ],
    })
    expect(parsed).toEqual([{ version: '1.0.30', features: [{ version: '1.0.30', ...feature }] }])
  })

  it('reads each of the three types, and no other', () => {
    const typed = (type: unknown, file: string) => ({ ...feature, type, file })
    const parsed = parseNotesIndex({
      releases: [
        {
          version: '1.0.30',
          features: [
            typed('Feature', 'a.md'),
            typed('Improvement', 'b.md'),
            typed('Fix', 'c.md'),
            typed('New', 'd.md'),
          ],
        },
      ],
    })
    expect(parsed?.[0]?.features.map(({ type, file }) => [type, file])).toEqual([
      ['Feature', 'a.md'],
      ['Improvement', 'b.md'],
      ['Fix', 'c.md'],
    ])
  })

  it('is no index when it is not a list of releases', () => {
    for (const bad of [null, 'x', 7, {}, { releases: 'none' }, []]) expect(parseNotesIndex(bad)).toBeUndefined()
  })

  it('leaves out what an index does not hold', () => {
    const parsed = parseNotesIndex({
      releases: [
        { version: 'latest', features: [feature] },
        { version: '1.0.31', features: 'none' },
        {
          version: '1.0.30',
          features: [
            feature,
            { ...feature, file: '../../secret.md' },
            { ...feature, file: 'images/a/b.png' },
            { ...feature, file: 'https://example.com/x.md' },
            { ...feature, title: '' },
            { ...feature, summary: 7 },
            { ...feature, title: 'x'.repeat(400) },
            { ...feature, file: 'untyped.md', type: undefined },
            { ...feature, file: 'unknown.md', type: 'Bugfix' },
            { ...feature, file: 'lower.md', type: 'fix' },
            'not a feature',
          ],
        },
        { version: '1.0.29', features: [] },
        7,
      ],
    })
    expect(parsed).toEqual([{ version: '1.0.30', features: [{ version: '1.0.30', ...feature }] }])
  })

  it('reads the index page for people the same way', () => {
    const readme = [
      '# Release notes',
      '',
      'Some words.',
      '',
      '## 1.0.32',
      '',
      '- **Improvement:** [Do not disturb button](1.0.32/do-not-disturb-button.md) (changed): the button shows only its',
      '  icon while it is off.',
      '',
      '## 1.0.30',
      '',
      '- **Feature:** [Split view](1.0.30/split-view.md): seshes side by side.',
      '- **Fix:** [A fix](1.0.30/a-fix.md): it works again.',
      '- **Bugfix:** [No such type](1.0.30/no-type.md): left out.',
      '- [Untyped](1.0.30/untyped.md): left out.',
      '- **Feature:** [Other](1.0.30/other.md) (replaces Quiet mode and Mute): another one.',
    ].join('\n')
    expect(parseNotesReadme(readme)).toEqual([
      {
        version: '1.0.32',
        features: [
          {
            version: '1.0.32',
            type: 'Improvement',
            title: 'Do not disturb button',
            file: 'do-not-disturb-button.md',
            summary: 'the button shows only its icon while it is off.',
            changed: 'changed',
          },
        ],
      },
      {
        version: '1.0.30',
        features: [
          {
            version: '1.0.30',
            type: 'Feature',
            title: 'Split view',
            file: 'split-view.md',
            summary: 'seshes side by side.',
          },
          { version: '1.0.30', type: 'Fix', title: 'A fix', file: 'a-fix.md', summary: 'it works again.' },
          {
            version: '1.0.30',
            type: 'Feature',
            title: 'Other',
            file: 'other.md',
            summary: 'another one.',
            changed: 'replaces Quiet mode and Mute',
          },
        ],
      },
    ])
  })
})
