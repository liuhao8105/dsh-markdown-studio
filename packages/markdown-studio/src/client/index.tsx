import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { TYPERT_REMOTE } from '../remote-client.ts'
import { StudioController } from './controller.ts'
import type { StudioRemoteNamespace } from './controller.ts'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import { MarkdownStudioTab } from './MarkdownStudioTab.tsx'
import { installStyles } from './styles.ts'

export const MARKDOWN_STUDIO_ID = '@wall/dsh-markdown-studio'
export const inject = ['remote', 'slots', 'sidebarRightTabs', 'sidebarRight']

function StudioBody({ controller }: { readonly controller: StudioController }) {
  return (
    <ErrorBoundary>
      <MarkdownStudioTab controller={controller} />
    </ErrorBoundary>
  )
}

interface ClientRemoteFace {
  $mount(contribution: typeof TYPERT_REMOTE): Promise<() => Promise<void>>
}

export async function apply(ctx: Context): Promise<() => Promise<void>> {
  const remote = ctx.remote as unknown as ClientRemoteFace
  const disposeRemote = await remote.$mount(TYPERT_REMOTE)
  const markdownStudio = ctx.get('remote.markdownStudio') as StudioRemoteNamespace | undefined
  if (markdownStudio === undefined) {
    await disposeRemote()
    throw new Error('markdown-studio Remote namespace did not activate after mount')
  }

  const disposeStyles = ctx.effect(() => installStyles(), 'markdown-studio: styles')
  const controller = new StudioController(markdownStudio, {
    open: () => ctx.sidebarRight.openTab('markdown-studio'),
  })
  const disposeTab = ctx.effect(() => ctx.sidebarRightTabs.register({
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
  }), 'markdown-studio: tab type')
  const disposeSlot = ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: MARKDOWN_STUDIO_ID },
    () => <StudioBody controller={controller} />,
  )), 'markdown-studio: tab body')
  const disposeController = ctx.effect(() => {
    controller.start()
    return () => controller.stop()
  }, 'markdown-studio: controller')
  return async () => {
    await disposeController()
    await disposeSlot()
    await disposeTab()
    await disposeStyles()
    await disposeRemote()
  }
}
