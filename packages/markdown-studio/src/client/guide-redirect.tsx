import { useEffect } from 'react'
import type { UseSidebarRightTabInfo } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'

export function shouldCreateWriterFromGuide(
  tabs: readonly { readonly sessionId: unknown; readonly kind: string }[],
  sessionId: string | undefined,
  navigationRevision: number,
): boolean {
  return navigationRevision > 0
    && sessionId !== undefined
    && tabs.some(tab => String(tab.sessionId) === sessionId && tab.kind === 'markdown-studio')
}

export function GuidePlusRedirect({ useTabInfo }: { readonly useTabInfo: UseSidebarRightTabInfo }) {
  const { tab } = useTabInfo()
  useEffect(() => {
    if (!tab.visible) return
    tab.actions.openTab('markdown-studio', { replaceTab: true })
    tab.actions.close()
  }, [tab])
  return null
}
