import { access, readdir } from 'node:fs/promises'
import path from 'node:path'
import { isRecord } from '../persistence/json-file'

export interface TitleRecord {
  kind: 'ai' | 'custom'
  title: string
}

/** A title the agent generated (`ai-title`) or the user set (`custom-title`), found in a transcript line. */
export function titleRecord(record: unknown): TitleRecord | undefined {
  if (!isRecord(record)) return undefined
  if (record.type === 'ai-title' && typeof record.aiTitle === 'string' && record.aiTitle.trim() !== '') {
    return { kind: 'ai', title: record.aiTitle.trim() }
  }
  if (record.type === 'custom-title' && typeof record.customTitle === 'string' && record.customTitle.trim() !== '') {
    return { kind: 'custom', title: record.customTitle.trim() }
  }
  return undefined
}

/** A quick check that a transcript line may hold a title, so other lines need not be parsed. */
export function isTitleLine(line: string): boolean {
  return line.includes('"ai-title"') || line.includes('"custom-title"')
}

/** Looks for the conversation's transcript under every project folder, without blocking. */
export async function searchTranscript(claudeHome: string, conversationId: string): Promise<string | undefined> {
  const projectsDir = path.join(claudeHome, 'projects')
  let keys: string[]
  try {
    keys = await readdir(projectsDir)
  } catch {
    return undefined
  }
  const candidates = keys.map((key) => path.join(projectsDir, key, `${conversationId}.jsonl`))
  const found = await Promise.all(
    candidates.map((file) =>
      access(file).then(
        () => true,
        () => false,
      ),
    ),
  )
  return candidates.find((_file, index) => found[index])
}
