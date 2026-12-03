import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { inflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../../test/temp-dir'

interface ZipModule {
  packExtension: (extensionDir: string, outDir: string) => string
}

const extensionDir = path.join(__dirname, '../../../../resources/browser-extension')
const script = path.join(__dirname, '../../../../scripts/extension-zip.mjs')
const tempDir = useTempDir()

/** Every file in a zip, read through its central directory. */
function unzip(archive: Buffer): Map<string, Buffer> {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const count = archive.readUInt16LE(end + 10)
  let at = archive.readUInt32LE(end + 16)
  const files = new Map<string, Buffer>()
  for (let index = 0; index < count; index++) {
    expect(archive.readUInt32LE(at)).toBe(0x02014b50)
    const compressed = archive.readUInt32LE(at + 20)
    const nameLength = archive.readUInt16LE(at + 28)
    const offset = archive.readUInt32LE(at + 42)
    const name = archive.subarray(at + 46, at + 46 + nameLength).toString('utf8')
    const dataAt = offset + 30 + archive.readUInt16LE(offset + 26) + archive.readUInt16LE(offset + 28)
    files.set(name, inflateRawSync(archive.subarray(dataAt, dataAt + compressed)))
    at += 46 + nameLength
  }
  return files
}

describe('the extension zip for the stores', () => {
  it("holds every file of the extension, the manifest without its key, named after the extension's version", async () => {
    const { packExtension } = (await import(pathToFileURL(script).href)) as ZipModule
    const file = packExtension(extensionDir, tempDir())
    const manifest = JSON.parse(readFileSync(path.join(extensionDir, 'manifest.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(path.basename(file)).toBe(`sesh-tabs-${String(manifest.version)}.zip`)
    const files = unzip(readFileSync(file))
    expect([...files.keys()].sort()).toEqual(readdirSync(extensionDir).sort())
    const { key, ...rest } = manifest
    expect(key).toEqual(expect.any(String))
    expect(JSON.parse(files.get('manifest.json')?.toString('utf8') ?? '')).toEqual(rest)
    expect(files.get('background.js')).toEqual(readFileSync(path.join(extensionDir, 'background.js')))
    // The same files give the same zip.
    expect(readFileSync(packExtension(extensionDir, tempDir()))).toEqual(readFileSync(file))
  })
})
