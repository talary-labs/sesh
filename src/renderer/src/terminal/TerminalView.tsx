import { useEffect, useRef } from 'react'
import { zoom } from '../actions'
import { registerTabFocus } from './focus-registry'
import { TerminalController } from './terminal-controller'
import styles from './TerminalView.module.css'

interface TerminalViewProps {
  /** The tab whose terminal this shows: a sesh id for its conversation. */
  tabId: string
  focused: boolean
  fontFamily: string
  fontSize: number
}

/** A tab's terminal. It stays mounted while hidden, so switching seshes or tabs never rebuilds a terminal. */
export function TerminalView({ tabId, focused, fontFamily, fontSize }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<TerminalController | null>(null)
  const fontRef = useRef({ fontFamily, fontSize })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const controller = new TerminalController(container, {
      tabId,
      ...fontRef.current,
      onZoom: zoom,
    })
    controllerRef.current = controller
    const unregister = registerTabFocus(tabId, () => controller.focus())
    return () => {
      unregister()
      controller.dispose()
      controllerRef.current = null
    }
  }, [tabId])

  useEffect(() => {
    fontRef.current = { fontFamily, fontSize }
    controllerRef.current?.setFont(fontFamily, fontSize)
  }, [fontFamily, fontSize])

  useEffect(() => {
    if (focused) controllerRef.current?.focus()
  }, [focused])

  return <div ref={containerRef} className={styles.terminal} data-testid="terminal" />
}
