import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { NOT_MARKDOWN_MESSAGE } from '../../shared/markdown'
import {
  BOOKMARKS_NOT_RUNNING,
  BOOKMARKS_OUTSIDE,
  THIS_PAGE_NOT_RUNNING,
  THIS_PAGE_OUTSIDE,
  fromBashPath,
  kindOf,
  runSeshOpen,
  type ClientSystem,
} from './client'
import type { OpenAnswer, OpenRequest } from './protocol'

interface Run {
  code: number
  asked: [string, OpenRequest][]
  openedNormally: string[]
  out: string[]
  err: string[]
}

const sesh = { SESH_OPEN_PIPE: 'pipe', SESH_OPEN_TOKEN: 'token' }
const cwd = path.resolve('/work/support')
const files = new Set([path.join(cwd, 'plan.md'), path.join(cwd, 'docs', 'notes.markdown'), path.join(cwd, 'run.sh')])

async function run(
  args: string[],
  env: NodeJS.ProcessEnv = sesh,
  answer: () => Promise<OpenAnswer> = () => Promise.resolve({ outcome: 'opened', message: 'Opened it.' }),
): Promise<Run> {
  const result: Omit<Run, 'code'> = { asked: [], openedNormally: [], out: [], err: [] }
  const system: ClientSystem = {
    env,
    cwd,
    isFile: (filePath) => files.has(filePath),
    ask: (pipe, request) => {
      result.asked.push([pipe, request])
      return answer()
    },
    openNormally: (address) => {
      result.openedNormally.push(address)
      return Promise.resolve()
    },
    print: (text) => result.out.push(text),
    printError: (text) => result.err.push(text),
  }
  return { code: await runSeshOpen(args, system), ...result }
}

describe('sesh-open', () => {
  it('asks the sesh to open the address, and prints its answer', async () => {
    const result = await run(['example.com/a'])
    expect(result.asked).toEqual([
      ['pipe', { version: 1, token: 'token', kind: 'page', target: 'https://example.com/a' }],
    ])
    expect(result).toMatchObject({ code: 0, out: ['Opened it.'], openedNormally: [] })
    expect((await run(['--kind', 'page', 'https://example.com/'])).asked).toHaveLength(1)
  })

  it('opens the page the normal way outside a sesh, when sesh does not answer and when the sesh is closed', async () => {
    for (const result of [
      await run(['https://example.com/'], {}),
      await run(['https://example.com/'], sesh, () => Promise.reject(new Error('ENOENT'))),
      await run(['https://example.com/'], sesh, () =>
        Promise.resolve({ outcome: 'not-open', message: 'This sesh is no longer open in sesh.' }),
      ),
    ]) {
      expect(result.code).toBe(0)
      expect(result.openedNormally).toEqual(['https://example.com/'])
      expect(result.out[0]).toMatch(/^Opened https:\/\/example.com\/ in the browser, outside sesh \(.+\)\.$/)
    }
  })

  it('exits 1 with sesh’s message on a problem, and refuses text that is not a web address', async () => {
    const problem = await run(['https://example.com/'], sesh, () =>
      Promise.resolve({ outcome: 'problem', message: 'Microsoft Edge was not found.' }),
    )
    expect(problem).toMatchObject({ code: 1, err: ['Microsoft Edge was not found.'] })
    const notAddress = await run(['not an address'])
    expect(notAddress).toMatchObject({ code: 1, asked: [], openedNormally: [] })
    expect(notAddress.err[0]).toContain('is not a web address')
  })

  it('opens a Markdown file named by a relative path, a full path, a file address or the flag', async () => {
    const plan = path.join(cwd, 'plan.md')
    const notes = path.join(cwd, 'docs', 'notes.markdown')
    const request = (target: string) => ['pipe', { version: 1, token: 'token', kind: 'markdown', target }]
    expect((await run(['plan.md'])).asked).toEqual([request(plan)])
    expect((await run([plan])).asked).toEqual([request(plan)])
    expect((await run(['--markdown', 'docs/notes.markdown'])).asked).toEqual([request(notes)])
    expect((await run(['--kind', 'markdown', pathToFileURL(plan).href])).asked).toEqual([request(plan)])
  })

  it('refuses a Markdown file that is missing, and a file that is not Markdown', async () => {
    const missing = await run(['gone.md'])
    expect(missing).toMatchObject({ code: 1, asked: [], err: [`${path.join(cwd, 'gone.md')} was not found.`] })
    expect(await run(['--markdown', 'run.sh'])).toMatchObject({ code: 1, asked: [], err: [NOT_MARKDOWN_MESSAGE] })
  })

  it('opens a Markdown file with its program outside a sesh', async () => {
    const result = await run(['plan.md'], {})
    expect(result.openedNormally).toEqual([path.join(cwd, 'plan.md')])
    expect(result.out[0]).toContain('with the program for Markdown files, outside sesh')
  })

  it('takes .md and .markdown paths as Markdown, and web addresses as pages', () => {
    expect(kindOf('plan.md')).toBe('markdown')
    expect(kindOf('C:\\notes\\PLAN.MD')).toBe('markdown')
    expect(kindOf('/c/dev/notes.markdown')).toBe('markdown')
    expect(kindOf('https://github.com/x/README.md')).toBe('page')
    expect(kindOf('example.com')).toBe('page')
  })

  it('reads a Git Bash drive path as Windows names it', () => {
    expect(fromBashPath('/c/dev/plan.md')).toBe('c:/dev/plan.md')
    expect(fromBashPath('/c')).toBe('c:/')
    expect(fromBashPath('/cd/plan.md')).toBe('/cd/plan.md')
    expect(fromBashPath('plan.md')).toBe('plan.md')
  })

  it('prints its usage for --help, and exits 2 on wrong arguments', async () => {
    expect(await run(['--help'])).toMatchObject({ code: 0, out: [expect.stringContaining('Usage: sesh-open')] })
    expect((await run([])).code).toBe(2)
    expect((await run(['a.com', 'b.com'])).code).toBe(2)
    expect((await run(['--kind', 'video', 'a.com'])).code).toBe(2)
  })

  it('asks the sesh to open a bookmark by name with its values as given', async () => {
    const result = await run(['--bookmark', 'Deskly ticket', '4521', 'project=a=b'])
    expect(result.asked).toEqual([
      [
        'pipe',
        { version: 1, token: 'token', kind: 'bookmark', target: 'Deskly ticket', args: ['4521', 'project=a=b'] },
      ],
    ])
    expect(result).toMatchObject({ code: 0, out: ['Opened it.'] })
  })

  it('lists bookmarks or favourites, with words to narrow them', async () => {
    expect((await run(['--bookmarks'])).asked[0]?.[1]).toMatchObject({ kind: 'bookmarks', target: 'own', args: [] })
    expect((await run(['--bookmarks', '--favourites', 'grafana'])).asked[0]?.[1]).toMatchObject({
      kind: 'bookmarks',
      target: 'favourites',
      args: ['grafana'],
    })
    expect((await run(['--favourites', '--bookmarks'])).asked[0]?.[1]).toMatchObject({ target: 'favourites' })
    expect((await run(['--bookmarks', '--edge'])).code).toBe(2)
  })

  it('opens and lists bookmarks only inside a sesh, with no fallback', async () => {
    for (const result of [
      await run(['--bookmarks'], {}),
      await run(['--bookmark', 'x'], sesh, () => Promise.resolve({ outcome: 'not-open', message: 'closed' })),
    ]) {
      expect(result).toMatchObject({ code: 1, err: [BOOKMARKS_OUTSIDE], openedNormally: [] })
    }
  })

  it('says sesh is not running when a sesh asks for bookmarks while sesh is closed', async () => {
    const result = await run(['--bookmark', 'x'], sesh, () => Promise.reject(new Error('ENOENT')))
    expect(result).toMatchObject({ code: 1, err: [BOOKMARKS_NOT_RUNNING], openedNormally: [] })
  })

  it("prints sesh's problem with exit code 1, and a listing with 0", async () => {
    const problem = await run(['--bookmark', 'x'], sesh, () =>
      Promise.resolve({ outcome: 'problem', message: 'No bookmark named "x".' }),
    )
    expect(problem).toMatchObject({ code: 1, err: ['No bookmark named "x".'] })
    const listed = await run(['--bookmarks'], sesh, () => Promise.resolve({ outcome: 'listed', message: 'A, B' }))
    expect(listed).toMatchObject({ code: 0, out: ['A, B'] })
  })

  it('asks the sesh to suggest a bookmark with its name and one address, and prints the answer', async () => {
    const address = 'https://stg.example.com/v/{id}/review'
    const result = await run(['--suggest-bookmark', 'Booking review', address], sesh, () =>
      Promise.resolve({ outcome: 'suggested', message: 'Shown to the user.' }),
    )
    expect(result.asked).toEqual([
      ['pipe', { version: 1, token: 'token', kind: 'suggest-bookmark', target: 'Booking review', args: [address] }],
    ])
    expect(result).toMatchObject({ code: 0, out: ['Shown to the user.'] })
    expect(await run(['--suggest-bookmark', 'Booking review', address], {})).toMatchObject({
      code: 1,
      err: [BOOKMARKS_OUTSIDE],
    })
    expect((await run(['--suggest-bookmark', 'Booking review'])).code).toBe(2)
    expect((await run(['--suggest-bookmark', ' ', address])).code).toBe(2)
    expect((await run(['--suggest-bookmark', 'a', address, 'extra'])).code).toBe(2)
    expect((await run([address, '--suggest-bookmark', 'a'])).code).toBe(2)
  })

  it('refuses bookmark flags mixed with others', async () => {
    expect((await run(['--bookmark'])).code).toBe(2)
    expect((await run(['--bookmarks', '--markdown'])).code).toBe(2)
    expect((await run(['--favourites', 'a.com'])).code).toBe(2)
    expect((await run(['--kind', 'bookmark', 'x'])).code).toBe(2)
  })

  it('sends the browser named with --browser, and refuses --browser for another kind or without a name', async () => {
    const result = await run(['--browser', 'chrome', 'example.com'])
    expect(result.asked).toEqual([
      ['pipe', { version: 1, token: 'token', kind: 'page', target: 'https://example.com/', browser: 'chrome' }],
    ])
    expect((await run(['example.com', '--browser', 'Firefox'])).asked[0]?.[1].browser).toBe('Firefox')
    expect((await run(['--browser', 'example.com'])).code).toBe(2)
    expect((await run(['example.com', '--browser'])).code).toBe(2)
    expect((await run(['--browser', '--kind', 'page', 'example.com'])).code).toBe(2)
    expect((await run(['--markdown', '--browser', 'chrome', 'plan.md'])).code).toBe(2)
  })

  it('says the named browser was not used when the page opens outside sesh', async () => {
    const result = await run(['--browser', 'chrome', 'https://example.com/'], {})
    expect(result.openedNormally).toEqual(['https://example.com/'])
    expect(result.out[0]).toMatch(/The browser named with --browser was not used\.$/)
  })
})

describe('sesh-page', () => {
  it('asks the sesh which page is in view, and prints the answer', async () => {
    const page = ['Title: Ticket 4821', 'Address: https://support.example.com/a/tickets/4821'].join('\n')
    const result = await run(['--this-page'], sesh, () => Promise.resolve({ outcome: 'listed', message: page }))
    expect(result.asked).toEqual([['pipe', { version: 1, token: 'token', kind: 'this-page', target: '' }]])
    expect(result).toMatchObject({ code: 0, out: [page] })
  })

  it('says why it cannot tell: refused, outside a sesh, or sesh not running', async () => {
    const refused = await run(['--this-page'], sesh, () => Promise.resolve({ outcome: 'problem', message: 'No.' }))
    expect(refused).toMatchObject({ code: 1, err: ['No.'] })
    expect(await run(['--this-page'], {})).toMatchObject({ code: 1, err: [THIS_PAGE_OUTSIDE], openedNormally: [] })
    const notRunning = await run(['--this-page'], sesh, () => Promise.reject(new Error('ENOENT')))
    expect(notRunning).toMatchObject({ code: 1, err: [THIS_PAGE_NOT_RUNNING] })
  })

  it('takes no other arguments, and --kind cannot ask for it', async () => {
    expect((await run(['--this-page', 'x'])).code).toBe(2)
    expect((await run(['example.com', '--this-page'])).code).toBe(2)
    expect((await run(['--kind', 'this-page', 'x'])).code).toBe(2)
  })
})
