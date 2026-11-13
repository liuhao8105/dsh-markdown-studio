import { useSyncExternalStore } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { TYPERT_REMOTE } from '../remote-client.ts'
import { StudioController } from './controller.ts'
import type { StudioRemoteNamespace } from './controller.ts'
import { ErrorBoundary } from './ErrorBoundary.tsx'

export const MARKDOWN_STUDIO_ID = '@wall/dsh-markdown-studio'
export const inject = ['remote', 'slots', 'sidebarRightTabs', 'sidebarRight']

function PlaceholderBody({ controller }: { readonly controller: StudioController }) {
  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  return (
    <ErrorBoundary>
      <section aria-label="Markdown 写作器">
        <strong>{view.draft?.title ?? 'Markdown 写作器'}</strong>
        <p>{view.error ?? '编辑器正在准备中…'}</p>
      </section>
    </ErrorBoundary>
  )
}

interface ClientRemoteFace {
  readonly markdownStudio: StudioRemoteNamespace
  $mount(contribution: typeof TYPERT_REMOTE): Promise<() => Promise<void>>
}

export async function apply(ctx: Context): Promise<() => Promise<void>> {
  const remote = ctx.remote as unknown as ClientRemoteFace
  const disposeRemote = await remote.$mount(TYPERT_REMOTE)
  const controller = new StudioController(remote.markdownStudio, {
    open: () => ctx.sidebarRight.openTab('markdown-studio'),
  })
  const disposeTab = ctx.sidebarRightTabs.register({
    id: MARKDOWN_STUDIO_ID,
    kind: 'markdown-studio',
    title: () => 'Markdown 写作器',
    keepMounted: true,
    guide: [{
      id: 'markdown-studio',
      order: 40,
      title: () => 'Markdown 写作器',
      description: () => '让 Harness 打开或新建 Markdown 草稿',
    }],
  })
  const disposeSlot = ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: MARKDOWN_STUDIO_ID },
    () => <PlaceholderBody controller={controller} />,
  ))
  controller.start()
  return async () => {
    controller.stop()
    disposeSlot()
    disposeTab()
    await disposeRemote()
  }
}
