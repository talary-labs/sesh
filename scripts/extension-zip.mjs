// Packs sesh's browser extension into a zip for the Edge Add-ons and Chrome Web Store uploads:
// out/browser-extension/sesh-tabs-<version>.zip. Usage: npm run extension:zip
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { crc32, deflateRawSync } from 'node:zlib'

/**
 * The extension's files as the stores take them, by their path in the zip: the manifest without its `key`, which the
 * stores refuse (they give the extension its id), and every other file as it is.
 */
export function storeFiles(extensionDir) {
  const files = new Map()
  for (const name of readdirSync(extensionDir, { recursive: true, withFileTypes: true })) {
    if (!name.isFile()) continue
    const file = path.join(name.parentPath, name.name)
    files.set(path.relative(extensionDir, file).replaceAll('\\', '/'), readFileSync(file))
  }
  const manifest = JSON.parse(files.get('manifest.json')?.toString('utf8') ?? '{}')
  delete manifest.key
  files.set('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'))
  return files
}

/** A zip archive of `files`, each compressed, in a stable order with a fixed date, so the same files give the same zip. */
export function zip(files) {
  const local = []
  const central = []
  let offset = 0
  for (const [name, data] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const nameBytes = Buffer.from(name, 'utf8')
    const compressed = deflateRawSync(data)
    const crc = crc32(data)
    // Version 2.0, UTF-8 names, deflate, 1980-01-01 00:00.
    const common = [20, 0x0800, 8, 0, 0x21, crc, compressed.length, data.length, nameBytes.length, 0]
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50, 0)
    writeFields(header, 4, common)
    local.push(header, nameBytes, compressed)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(20, 4)
    writeFields(entry, 6, common)
    entry.writeUInt32LE(offset, 42)
    central.push(entry, nameBytes)
    offset += header.length + nameBytes.length + compressed.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.size, 8)
  end.writeUInt16LE(files.size, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, directory, end])
}

/** Writes the fields local and central headers share, from version needed to extra length. */
function writeFields(buffer, at, [version, flags, method, time, date, crc, compressed, size, nameLength, extra]) {
  buffer.writeUInt16LE(version, at)
  buffer.writeUInt16LE(flags, at + 2)
  buffer.writeUInt16LE(method, at + 4)
  buffer.writeUInt16LE(time, at + 6)
  buffer.writeUInt16LE(date, at + 8)
  buffer.writeUInt32LE(crc, at + 10)
  buffer.writeUInt32LE(compressed, at + 14)
  buffer.writeUInt32LE(size, at + 18)
  buffer.writeUInt16LE(nameLength, at + 22)
  buffer.writeUInt16LE(extra, at + 24)
}

/** Packs the extension in `extensionDir` into `outDir`; returns the zip's path. */
export function packExtension(extensionDir, outDir) {
  const files = storeFiles(extensionDir)
  const { version } = JSON.parse(files.get('manifest.json').toString('utf8'))
  mkdirSync(outDir, { recursive: true })
  const file = path.join(outDir, `sesh-tabs-${version}.zip`)
  writeFileSync(file, zip(files))
  return file
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
  const file = packExtension(
    path.join(root, 'resources', 'browser-extension'),
    path.join(root, 'out', 'browser-extension'),
  )
  console.log(`Wrote ${path.relative(root, file)}`)
}
