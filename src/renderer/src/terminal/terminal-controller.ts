import { FitAddon } from '@xterm/addon-fit'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal, type ITheme } from '@xterm/xterm'
import { SCROLLBACK_LINES } from '../../../shared/terminal'
import { clipboardKeyAction } from './clipboard-keys'
import { clipboardPaste, dropPaste, type TerminalPaste } from './paste'

export interface TerminalControllerOptions {
  /** The tab whose terminal this shows. */
  tabId: string
  fontFamily: string
  fontSize: number
  /** Ctrl+wheel: +1 to make text bigger, -1 smaller. */
  onZoom: (step: 1 | -1) => void
}

/**
 * How long the narrower width lasts. Well above the 33 ms at which Windows tells a program its size, as two changes
 * that reach it closer together than that, as on a busy PC, look like none.
 */
const REDRAW_NUDGE_MS = 250

// Windows Terminal's default "Campbell" colours.
const THEME: ITheme = {
  background: '#0c0c0c',
  foreground: '#cccccc',
  cursor: '#ffffff',
  selectionBackground: '#3a5f8f',
  black: '#0c0c0c',
  red: '#c50f1f',
  green: '#13a10e',
  yellow: '#c19c00',
  blue: '#0037da',
  magenta: '#881798',
  cyan: '#3a96dd',
  white: '#cccccc',
  brightBlack: '#767676',
  brightRed: '#e74856',
  brightGreen: '#16c60c',
  brightYellow: '#f9f1a5',
  brightBlue: '#3b78ff',
  brightMagenta: '#b4009e',
  brightCyan: '#61d6d6',
  brightWhite: '#f2f2f2',
}

/**
 * Shows one tab's terminal in an element: renders it, sends keys to its process, and keeps it in step with the
 * terminal in the main process (a snapshot first, then live output).
 */
export class TerminalController {
  private readonly terminal: Terminal
  private readonly fit = new FitAddon()
  private readonly cleanups: (() => void)[] = []
  private disposed = false
  /** Set once the main process shows this terminal here; input and size changes go to it. */
  private viewId?: string
  /** What was typed before the terminal was shown here, sent once it is. */
  private typedEarly = ''

  constructor(
    private readonly container: HTMLElement,
    private readonly options: TerminalControllerOptions,
  ) {
    const links = {
      activate: (event: MouseEvent, uri: string) => this.openLink(event, uri),
      hover: (_event: MouseEvent, uri: string) => (this.container.title = `Ctrl+click to open ${uri}`),
      leave: () => this.container.removeAttribute('title'),
    }
    this.terminal = new Terminal({
      // Named links (OSC 8) open as plain ones do, not through the terminal's own handler with its warning.
      linkHandler: links,
      fontFamily: options.fontFamily,
      fontSize: options.fontSize,
      scrollback: SCROLLBACK_LINES,
      allowProposedApi: true,
      cursorBlink: true,
      rightClickSelectsWord: false,
      theme: THEME,
    })
    this.terminal.loadAddon(this.fit)
    this.terminal.loadAddon(new Unicode11Addon())
    this.terminal.unicode.activeVersion = '11'
    this.terminal.loadAddon(new WebLinksAddon(links.activate, links))
    this.terminal.open(container)
    this.useWebgl()

    this.terminal.attachCustomKeyEventHandler((event) => this.onKey(event))
    const input = this.terminal.onData((data) => {
      if (this.viewId) window.sesh.terminal.input(this.viewId, data)
      else this.typedEarly += data
    })
    const resize = this.terminal.onResize(
      ({ cols, rows }) => this.viewId && window.sesh.terminal.resize(this.viewId, cols, rows),
    )
    this.cleanups.push(
      () => input.dispose(),
      () => resize.dispose(),
    )
    this.listen(container, 'contextmenu', (event) => void this.showContextMenu(event))
    // Capture, so the terminal's own paste handling never sees the event.
    this.listen(container, 'paste', (event) => this.onPaste(event), { capture: true })
    this.listen(container, 'dragover', (event) => this.onDragOver(event))
    this.listen(container, 'dragleave', (event) => this.onDragLeave(event))
    this.listen(container, 'drop', (event) => this.onDrop(event))
    this.listen(container, 'wheel', (event) => this.onWheel(event), { capture: true, passive: false })

    const observer = new ResizeObserver(() => this.fitToContainer())
    observer.observe(container)
    this.cleanups.push(() => observer.disconnect())

    void this.connect()
  }

  focus(): void {
    this.terminal.focus()
  }

  setFont(fontFamily: string, fontSize: number): void {
    this.terminal.options.fontFamily = fontFamily
    this.terminal.options.fontSize = fontSize
    this.fitToContainer()
  }

  dispose(): void {
    this.disposed = true
    for (const cleanup of this.cleanups.splice(0)) cleanup()
    if (this.viewId) window.sesh.terminal.detach(this.viewId)
    this.terminal.dispose()
  }

  /**
   * Asks the main process to show the terminal here. Output for the new view can arrive before its id is known
   * here, so output is held until the snapshot is written.
   */
  private async connect(): Promise<void> {
    let held: { viewId: string; data: string }[] | undefined = []
    this.cleanups.push(
      window.sesh.terminal.onOutput((viewId, data) => {
        if (held) held.push({ viewId, data })
        else if (viewId === this.viewId) this.terminal.write(data)
      }),
    )
    try {
      const { viewId, snapshot } = await window.sesh.terminal.attach(this.options.tabId)
      if (this.disposed) {
        window.sesh.terminal.detach(viewId)
        return
      }
      this.viewId = viewId
      this.terminal.resize(snapshot.cols, snapshot.rows)
      this.terminal.write(snapshot.data)
      for (const output of held) if (output.viewId === viewId) this.terminal.write(output.data)
      this.fitToContainer()
      if (snapshot.redraw) this.askForRedraw(viewId)
      if (this.typedEarly) window.sesh.terminal.input(viewId, this.typedEarly)
      this.typedEarly = ''
    } catch (error) {
      console.error('Could not show the terminal', error)
      if (!this.disposed) this.terminal.write('\r\n[sesh could not show this terminal. Close it and start again.]\r\n')
    } finally {
      held = undefined
    }
  }

  /**
   * Makes the program draw its whole screen again, as one that moves the cursor by line counts (such as Claude Code)
   * draws out of place after its screen was shown at another size. A change of width is what makes such programs redraw.
   */
  private askForRedraw(viewId: string): void {
    const { cols, rows } = this.terminal
    if (cols < 2) return
    window.sesh.terminal.resize(viewId, cols - 1, rows)
    setTimeout(() => {
      if (!this.disposed && this.viewId === viewId) {
        window.sesh.terminal.resize(viewId, this.terminal.cols, this.terminal.rows)
      }
    }, REDRAW_NUDGE_MS)
  }

  private useWebgl(): void {
    try {
      const webgl = new WebglAddon()
      // Losing the GPU context falls back to the DOM renderer instead of a blank terminal.
      webgl.onContextLoss(() => webgl.dispose())
      this.terminal.loadAddon(webgl)
    } catch {
      // No WebGL here: the DOM renderer stays in use.
    }
  }

  private fitToContainer(): void {
    // A hidden sesh has no size; it is fitted when it is shown again.
    if (this.disposed || this.container.clientWidth === 0 || this.container.clientHeight === 0) return
    this.fit.fit()
  }

  private onKey(event: KeyboardEvent): boolean {
    const action = clipboardKeyAction(event, this.terminal.hasSelection())
    if (action === null) return true
    // The browser's own paste reads the clipboard during the key press, before a dictation tool that sent the key
    // puts its old content back; the paste event handler takes it from there.
    if (action === 'paste') return false
    event.preventDefault()
    if (event.type === 'keydown' && action === 'copy') void this.copySelection()
    return false
  }

  private async copySelection(): Promise<void> {
    const text = this.terminal.getSelection()
    this.terminal.clearSelection()
    await window.sesh.clipboard.writeText(text)
  }

  private onPaste(event: ClipboardEvent): void {
    event.preventDefault()
    event.stopPropagation()
    const data = event.clipboardData
    if (!data) return
    this.put(clipboardPaste(data.getData('text/plain'), filePaths(data), window.sesh.platform))
  }

  private onDragOver(event: DragEvent): void {
    const types = event.dataTransfer?.types ?? []
    if (!types.includes('Files') && !types.includes('text/plain')) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    this.container.dataset.dropping = types.includes('Files')
      ? 'Drop to paste the file paths'
      : 'Drop to paste the text'
  }

  private onDragLeave(event: DragEvent): void {
    // Moving between the terminal's own parts also leaves one of them.
    if (event.relatedTarget instanceof Node && this.container.contains(event.relatedTarget)) return
    delete this.container.dataset.dropping
  }

  private onDrop(event: DragEvent): void {
    delete this.container.dataset.dropping
    const data = event.dataTransfer
    if (!data) return
    event.preventDefault()
    event.stopPropagation()
    this.put(dropPaste(data.getData('text/plain'), filePaths(data)))
    this.terminal.focus()
  }

  private put(paste: TerminalPaste): void {
    if (paste.kind === 'text') this.terminal.paste(paste.text)
    else if (paste.kind === 'keys' && this.viewId) window.sesh.terminal.input(this.viewId, paste.keys)
  }

  private async showContextMenu(event: MouseEvent): Promise<void> {
    event.preventDefault()
    const choice = await window.sesh.terminal.showContextMenu(this.terminal.hasSelection())
    if (choice === 'copy') await this.copySelection()
    this.terminal.focus()
    // Pasting into what has the keyboard, so the terminal must have it first.
    if (choice === 'paste') await window.sesh.terminal.paste()
  }

  private onWheel(event: WheelEvent): void {
    if (!event.ctrlKey || event.deltaY === 0) return
    event.preventDefault()
    event.stopPropagation()
    this.options.onZoom(event.deltaY < 0 ? 1 : -1)
  }

  private openLink(event: MouseEvent, uri: string): void {
    if ((event.ctrlKey || event.metaKey) && /^https?:/i.test(uri))
      void window.sesh.terminal.openLink(this.options.tabId, uri)
  }

  private listen<K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, listener, options)
    this.cleanups.push(() => target.removeEventListener(type, listener, options))
  }
}

function filePaths(data: DataTransfer): string[] {
  return Array.from(data.files, (file) => window.sesh.pathForFile(file))
}
