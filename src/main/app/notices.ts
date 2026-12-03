import { EventEmitter } from 'node:events'

/** Reports something the user should know about, such as saved data that could not be read. */
export type ReportProblem = (message: string) => void

/** Problems found by the main process, kept until the renderer asks for them. Emits 'added' for each new one. */
export class Notices extends EventEmitter<{ added: [string] }> {
  private readonly messages: string[] = []

  readonly report: ReportProblem = (message) => {
    this.messages.push(message)
    this.emit('added', message)
  }

  list(): string[] {
    return [...this.messages]
  }
}
