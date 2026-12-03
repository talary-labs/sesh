import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { ConversationIndex } from './conversation-index'
import { ProjectsWatcher } from './projects-watcher'

const tempDir = useTempDir()
const watchers: ProjectsWatcher[] = []
afterEach(() => {
  for (const watcher of watchers.splice(0)) watcher.stop()
})

function prompt(text: string): string {
  return JSON.stringify({
    type: 'user',
    cwd: '/work',
    timestamp: '2026-11-01T10:00:00.000Z',
    message: { content: text },
  })
}

/** A watcher whose fallback full scan is too slow to matter, so only watching can explain what the test sees. */
async function watch(projectsDir: string): Promise<ConversationIndex> {
  const index = new ConversationIndex(projectsDir)
  const watcher = new ProjectsWatcher(index, projectsDir, { fullScanMs: 60_000, tickMs: 60_000 })
  watchers.push(watcher)
  await watcher.start()
  return index
}

describe('ProjectsWatcher', () => {
  it('picks up a new transcript in a watched project folder', async () => {
    const projectsDir = path.join(tempDir(), 'projects')
    const folder = path.join(projectsDir, '-work')
    mkdirSync(folder, { recursive: true })
    const index = await watch(projectsDir)

    writeFileSync(path.join(folder, 'a.jsonl'), prompt('hello') + '\n')
    await vi.waitFor(() => expect(index.get('a')?.summary.firstPrompt).toBe('hello'), { timeout: 3000 })
  })

  it('picks up a new project folder and the transcript in it', async () => {
    const projectsDir = path.join(tempDir(), 'projects')
    mkdirSync(projectsDir)
    const index = await watch(projectsDir)

    const folder = path.join(projectsDir, '-work-new')
    mkdirSync(folder)
    writeFileSync(path.join(folder, 'b.jsonl'), prompt('new folder') + '\n')
    await vi.waitFor(() => expect(index.get('b')?.summary.firstPrompt).toBe('new folder'), { timeout: 3000 })

    writeFileSync(path.join(folder, 'c.jsonl'), prompt('later') + '\n')
    await vi.waitFor(() => expect(index.get('c')?.summary.firstPrompt).toBe('later'), { timeout: 3000 })
  })

  it('reads just the transcript that changed, not its whole folder', async () => {
    const projectsDir = path.join(tempDir(), 'projects')
    const folder = path.join(projectsDir, '-work')
    mkdirSync(folder, { recursive: true })
    const index = await watch(projectsDir)
    const scanFolder = vi.spyOn(index, 'scanFolder')

    writeFileSync(path.join(folder, 'e.jsonl'), prompt('just this one') + '\n')
    await vi.waitFor(() => expect(index.get('e')?.summary.firstPrompt).toBe('just this one'), { timeout: 3000 })
    expect(scanFolder).not.toHaveBeenCalled()
  })

  it('says it scanned only after a full scan that read every folder', async () => {
    const projectsDir = tempDir()
    let complete = false
    const index = {
      scanAll: vi.fn(() => Promise.resolve(complete)),
      scanFolder: vi.fn(() => Promise.resolve()),
      scanFile: vi.fn(() => Promise.resolve()),
    }
    const watcher = new ProjectsWatcher(index, projectsDir, { fullScanMs: 0, tickMs: 60_000 })
    watchers.push(watcher)
    const scanned = vi.fn()
    watcher.on('scanned', scanned)
    await watcher.start()
    expect(scanned).not.toHaveBeenCalled()

    complete = true
    await watcher['runFullScan']()
    expect(scanned).toHaveBeenCalledTimes(1)
  })

  it('finds a projects folder made after it started, without waiting for the next full scan', async () => {
    const projectsDir = path.join(tempDir(), 'projects')
    const index = new ConversationIndex(projectsDir)
    const watcher = new ProjectsWatcher(index, projectsDir, { fullScanMs: 60_000, tickMs: 100 })
    watchers.push(watcher)
    await watcher.start()

    mkdirSync(path.join(projectsDir, '-work'), { recursive: true })
    writeFileSync(path.join(projectsDir, '-work', 'd.jsonl'), prompt('first ever') + '\n')
    await vi.waitFor(() => expect(index.get('d')?.summary.firstPrompt).toBe('first ever'), { timeout: 3000 })
  })
})
