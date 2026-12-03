import type { ReportProblem } from '../app/notices'
import { readJsonFile, writeJsonFileAtomic, type Parsed } from './json-file'
import { errorMessage } from '../../shared/errors'

/**
 * The JSON file behind a store. Problems with it are reported, never thrown, so a bad file or a failed write cannot
 * stop sesh. A file from a newer sesh is never overwritten: the store works from an empty state and keeps nothing.
 */
export class StoreFile<T> {
  private readOnly = false

  /** `what` names the content in messages, for example "Your settings". */
  constructor(
    readonly path: string,
    private readonly what: string,
    private readonly report: ReportProblem,
  ) {}

  load(parse: (raw: unknown) => Parsed<T>): T | undefined {
    const result = readJsonFile(this.path, parse)
    switch (result.kind) {
      case 'ok':
        return result.value
      case 'missing':
        return undefined
      case 'newer':
        this.readOnly = true
        this.report(
          `${this.what} were saved by a newer version of sesh. This version leaves them as they are, so changes ` +
            'made now are not kept. Update sesh to work with them again.',
        )
        return undefined
      case 'set-aside':
        this.report(
          `${this.what} could not be read, so sesh started without them.` +
            (result.asidePath ? ` The unreadable file was kept at ${result.asidePath}.` : ''),
        )
        return undefined
    }
  }

  save(value: unknown): void {
    if (this.readOnly) return
    try {
      writeJsonFileAtomic(this.path, value)
    } catch (error) {
      this.report(`${this.what} could not be saved: ${errorMessage(error)}`)
    }
  }
}
