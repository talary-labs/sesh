import { Eye, FileText, Globe, MessageSquareShare, X } from 'lucide-react'
import type { AgentRequest } from '../../../shared/agent-requests'
import { BROWSERS } from '../../../shared/browsers'
import { useAppStore, useWebBrowser } from '../store'
import { focusTab } from '../terminal/focus-registry'
import { Button } from '../components/Button'
import styles from './AgentRequestsBar.module.css'

interface AgentRequestsBarProps {
  requests: AgentRequest[]
  /** The tab that gets the keyboard back once a request is answered. */
  shownTabId: string
}

/**
 * The pages and Markdown files the agent or a tool asked to open in a sesh, and its asks to be told the page in view,
 * each waiting for the user.
 */
export function AgentRequestsBar({ requests, shownTabId }: AgentRequestsBarProps) {
  const usual = useWebBrowser()
  const open = async (requestId: string): Promise<void> => {
    focusTab(shownTabId)
    const problem = await window.sesh.agentRequests.open(requestId)
    if (problem) useAppStore.getState().addNotices([problem])
  }
  const dismiss = (requestId: string): void => {
    focusTab(shownTabId)
    void window.sesh.agentRequests.dismiss(requestId)
  }
  return (
    <ul className={styles.requests} aria-label="Pages and files the agent wants to open">
      {requests.map((request) => {
        if (request.kind === 'this-page') {
          return (
            <li key={request.id} className={styles.request} data-agent-request-id={request.id}>
              <MessageSquareShare size={16} aria-hidden />
              <span className={styles.text} title={request.target}>
                The agent wants to know which page you are looking at:{' '}
                <span className={styles.address}>{request.label ?? request.target}</span> ({hostOf(request.target)})
              </span>
              <Button
                icon={Eye}
                label="Tell the agent"
                tooltip="Tell the agent this page's title and address. It does not see what the page contains."
                onClick={() => void open(request.id)}
              />
              <Button
                icon={X}
                label="Dismiss"
                tooltip="Do not tell the agent. It is told you chose not to share the page."
                onClick={() => dismiss(request.id)}
              />
            </li>
          )
        }
        const page = request.kind === 'page'
        return (
          <li key={request.id} className={styles.request} data-agent-request-id={request.id}>
            <MessageSquareShare size={16} aria-hidden />
            {page && request.label ? (
              <span className={styles.text} title={request.target}>
                The agent wants to open <span className={styles.address}>{request.label}</span> (
                {hostOf(request.target)})
              </span>
            ) : page ? (
              <span className={styles.text}>
                The agent wants to open <span className={styles.address}>{request.target}</span>
                {request.browser && ` in ${BROWSERS[request.browser].name}`}
              </span>
            ) : (
              <span className={styles.text} title={request.target}>
                The agent wants to open the Markdown file{' '}
                <span className={styles.address}>{fileName(request.target)}</span>
              </span>
            )}
            <Button
              icon={page ? Globe : FileText}
              label={request.outside ? 'Open' : 'Open in sesh'}
              tooltip={
                request.outside
                  ? `Open this ${page ? 'page in the browser' : 'file with its program'}, outside sesh, as your settings say. It waited because Do not disturb was on`
                  : page
                    ? `Open this page in a new ${BROWSERS[request.browser ?? usual].name} window of this sesh`
                    : `Show ${request.target} formatted, as a tab of this sesh`
              }
              onClick={() => void open(request.id)}
            />
            <Button
              icon={X}
              label="Dismiss"
              tooltip={`Do not open this ${page ? 'page' : 'file'}. The agent is not told.`}
              onClick={() => dismiss(request.id)}
            />
          </li>
        )
      })}
    </ul>
  )
}

/** The last part of a path, on any system. */
function fileName(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath
}

/** The site of a web address, shown so a bookmark's name cannot hide where it goes. */
function hostOf(address: string): string {
  try {
    return new URL(address).host
  } catch {
    return address
  }
}
