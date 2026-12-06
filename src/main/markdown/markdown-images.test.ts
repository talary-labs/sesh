import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { markdownImageUrl } from '../../shared/markdown'
import { useTempDir } from '../test/temp-dir'
import { allowedImage, answerImageRequest, isInside, type ImageFiles } from './markdown-images'

const tempDir = useTempDir()

/** A sesh folder with docs/plan.md, a picture beside it, one in the sesh folder and one outside both. */
function layout() {
  const root = realpathSync.native(tempDir())
  const sesh = path.join(root, 'sesh')
  const docs = path.join(sesh, 'docs')
  const outside = path.join(root, 'outside')
  mkdirSync(docs, { recursive: true })
  mkdirSync(outside)
  writeFileSync(path.join(docs, 'plan.md'), '# Plan')
  writeFileSync(path.join(docs, 'beside.png'), 'png')
  writeFileSync(path.join(sesh, 'top.png'), 'png')
  writeFileSync(path.join(outside, 'secret.png'), 'png')
  writeFileSync(path.join(docs, 'notes.txt'), 'text')
  writeFileSync(path.join(docs, '..logo.png'), 'png')
  return { place: { file: path.join(docs, 'plan.md'), seshFolder: sesh }, docs, sesh, outside }
}

describe('allowedImage', () => {
  it("shows pictures in the file's folder and the sesh's folder", async () => {
    const { place, docs, sesh } = layout()
    expect(await allowedImage(place, 'beside.png')).toBe(path.join(docs, 'beside.png'))
    expect(await allowedImage(place, '../top.png')).toBe(path.join(sesh, 'top.png'))
    expect(await allowedImage(place, path.join(sesh, 'top.png'))).toBe(path.join(sesh, 'top.png'))
    expect(await allowedImage(place, '..logo.png')).toBe(path.join(docs, '..logo.png'))
  })

  it('refuses pictures outside both, other files, missing and large files', async () => {
    const { place, outside } = layout()
    expect(await allowedImage(place, '../../outside/secret.png')).toBeUndefined()
    expect(await allowedImage(place, path.join(outside, 'secret.png'))).toBeUndefined()
    expect(await allowedImage(place, 'notes.txt')).toBeUndefined()
    expect(await allowedImage(place, 'gone.png')).toBeUndefined()
    expect(await allowedImage(place, 'beside.png', 2)).toBeUndefined()
  })

  it('follows links, so a link inside cannot reach a picture outside', async ({ skip }) => {
    const { place, docs, outside } = layout()
    try {
      symlinkSync(path.join(outside, 'secret.png'), path.join(docs, 'link.png'))
    } catch {
      skip('links cannot be made here')
    }
    expect(await allowedImage(place, 'link.png')).toBeUndefined()
  })
})

describe('allowedImage and other computers', () => {
  const BS = String.fromCharCode(92)
  it('refuses network and device paths without touching them', async () => {
    const realpath = vi.fn<ImageFiles['realpath']>()
    const stat = vi.fn<ImageFiles['stat']>()
    const files: ImageFiles = { realpath, stat }
    const place = { file: path.resolve('/work/docs/plan.md'), seshFolder: path.resolve('/work') }
    const backslashed = [`${BS}${BS}host${BS}share${BS}a.png`, `${BS}${BS}.${BS}pipe${BS}x.png`]
    const everywhere = ['//host/share/a.png', `/${BS}host${BS}share${BS}a.png`]
    for (const source of [...everywhere, ...(process.platform === 'win32' ? backslashed : [])]) {
      expect(await allowedImage(place, source, 1000, files)).toBeUndefined()
    }
    expect(realpath).not.toHaveBeenCalled()
    expect(stat).not.toHaveBeenCalled()
  })

  it.skipIf(process.platform === 'win32')('takes a backslash as part of a file name where it is one', async () => {
    const seen: string[] = []
    const files: ImageFiles = {
      realpath: (filePath) => (seen.push(filePath), Promise.resolve(filePath)),
      stat: () => Promise.resolve({ isFile: () => true, size: 3 }),
    }
    const place = { file: '/work/docs/plan.md', seshFolder: '/work' }
    const source = `${BS}${BS}host${BS}share${BS}a.png`
    expect(await allowedImage(place, source, 1000, files)).toBe(path.join('/work/docs', source))
    expect(seen).toContain(path.join('/work/docs', source))
  })

  it.skipIf(process.platform !== 'win32')('shows a picture on the share the file itself is on', async () => {
    const share = `${BS}${BS}host${BS}share${BS}work`
    const files: ImageFiles = {
      realpath: (filePath) => Promise.resolve(filePath),
      stat: () => Promise.resolve({ isFile: () => true, size: 3 }),
    }
    const place = { file: `${share}${BS}plan.md`, seshFolder: share }
    expect(await allowedImage(place, 'beside.png', 1000, files)).toBe(`${share}${BS}beside.png`)
  })

  it('counts a name that starts with two dots as inside', () => {
    const root = path.resolve('/work')
    expect(isInside(root, path.join(root, '..logo.png'))).toBe(true)
    expect(isInside(root, path.join(root, 'docs', 'a.png'))).toBe(true)
    expect(isInside(root, path.resolve('/other/a.png'))).toBe(false)
    expect(isInside(root, path.resolve('/work-other/a.png'))).toBe(false)
    expect(isInside(root, root)).toBe(false)
  })
})

describe('answerImageRequest', () => {
  it('serves an allowed picture with its type, and 404 for everything else', async () => {
    const { place } = layout()
    const placeOf = (tabId: string) => (tabId === 's/m1' ? place : undefined)
    const ok = await answerImageRequest(markdownImageUrl('s/m1', 'beside.png'), placeOf)
    expect(ok.status).toBe(200)
    expect(ok.headers.get('content-type')).toBe('image/png')
    expect(ok.headers.get('content-security-policy')).toBe("default-src 'none'; style-src 'unsafe-inline'")
    expect(ok.headers.get('x-content-type-options')).toBe('nosniff')
    expect(await ok.text()).toBe('png')
    for (const url of [
      markdownImageUrl('s/m2', 'beside.png'),
      markdownImageUrl('s/m1', '../../outside/secret.png'),
      'sesh-md://image/?tab=s%2Fm1',
      'https://example.com/a.png',
      'not a url',
    ]) {
      expect((await answerImageRequest(url, placeOf)).status).toBe(404)
    }
  })
})
