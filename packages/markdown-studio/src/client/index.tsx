import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { SidebarRightTabInfo, UseSidebarRightTabInfo } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { TYPERT_REMOTE } from '../remote-client.ts'
import { OpenCoordinator } from './controller.ts'
import type { StudioRemoteNamespace } from './controller.ts'
import { StudioControllerRegistry } from './controller-registry.ts'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import { MarkdownStudioTab } from './MarkdownStudioTab.tsx'
import { ObsidianFolder, type VaultRemote } from './ObsidianFolder.tsx'
import { useVaultTitle } from './vault-title.ts'
import { StudioTitle, TabTitle } from './StudioTitle.tsx'
import { studioLabel } from './label.ts'
import { installStyles } from './styles.ts'

export const MARKDOWN_STUDIO_ID = '@wall/dsh-markdown-studio'
export const inject = ['remote', 'slots', 'sidebarRightTabs', 'sidebarRight']

declare module '@deepseek-ai/dsh-client-ui-sidebar-right/client' {
  interface SidebarRightTabParamsMap {
    'markdown-studio': { readonly draftKey?: string }
  }
}

function draftKeyOf(tab: SidebarRightTabInfo['tab']): string {
  const params = tab.navigation.params as { readonly draftKey?: unknown } | undefined
  return typeof params?.draftKey === 'string' && params.draftKey.length > 0 ? params.draftKey : tab.contentId
}

type CloseWriters = Map<string, () => Promise<void>>
type WriterTabs = Map<SidebarRightTabInfo['tab']['id'], () => void>

export function existingWriter<T extends { tabId: string; kind: string; sessionId: string }>(
  tabs: readonly T[], session: string | undefined, recent: readonly string[],
): T | undefined {
  const writers = tabs.filter(tab => tab.sessionId === session && tab.kind === 'markdown-studio')
  for (const id of recent) {
    const match = writers.find(tab => tab.tabId === id)
    if (match) return match
  }
  return writers.at(-1)
}

function StudioBody({ registry, useTabInfo, remote, writers, closers }: {
  readonly closers: CloseWriters
  readonly writers: WriterTabs
  readonly remote: VaultRemote
  readonly registry: StudioControllerRegistry
  readonly useTabInfo: UseSidebarRightTabInfo
}) {
  const { tab } = useTabInfo()
  const [vault, setVault] = useState(false)
  useEffect(() => {
    if (tab.visible) {
      writers.delete(tab.id)
      writers.set(tab.id, () => setVault(false))
    }
  }, [tab.visible, tab.id, writers])
  useEffect(() => () => { writers.delete(tab.id) }, [tab.id, writers])
  const controller = registry.get(draftKeyOf(tab), tab.contentId)
  useEffect(() => {
    const key = draftKeyOf(tab)
    const close = async () => { await controller.flush(); tab.actions.close() }
    closers.set(key, close)
    return () => { if (closers.get(key) === close) closers.delete(key) }
  }, [controller, closers, tab])
  useEffect(() => {
    if (tab.visible && !vault) void controller.activate().catch(() => undefined)
  }, [controller, tab.visible, vault])
  return (
    <ErrorBoundary>
      <div hidden={vault} style={{height: '100%'}}>
        <MarkdownStudioTab controller={controller} openVault={() => setVault(true)} openHome={() => tab.actions.openTab('guide')} />
      </div>
      {vault && <ObsidianFolder tabId={tab.id} remote={remote} draftScope={tab.contentId} returnToDraft={() => setVault(false)} openHome={() => tab.actions.openTab('guide')} />}
    </ErrorBoundary>
  )
}

function StudioTitleSlot({ registry, useTabInfo }: {
  readonly registry: StudioControllerRegistry
  readonly useTabInfo: UseSidebarRightTabInfo
}) {
  const { tab } = useTabInfo()
  const vaultTitle = useVaultTitle(tab.id)
  if (vaultTitle !== undefined) return <TabTitle label={vaultTitle} />
  return <StudioTitle controller={registry.get(draftKeyOf(tab), tab.contentId)} />
}

interface ClientRemoteFace {
  $mount(contribution: typeof TYPERT_REMOTE): Promise<() => Promise<void>>
}

export async function apply(ctx: Context): Promise<() => Promise<void>> {
  const remote = ctx.remote as unknown as ClientRemoteFace
  const disposeRemote = await remote.$mount(TYPERT_REMOTE)
  const markdownStudio = ctx.get('remote.markdownStudio') as (StudioRemoteNamespace & VaultRemote) | undefined
  if (markdownStudio === undefined) {
    await disposeRemote()
    throw new Error('markdown-studio Remote namespace did not activate after mount')
  }

  const disposeStyles = ctx.effect(() => installStyles(), 'markdown-studio: styles')
  const writers: WriterTabs = new Map()
  const closers: CloseWriters = new Map()
  const registry = new StudioControllerRegistry(markdownStudio)
  const coordinator = new OpenCoordinator(markdownStudio, {
    close: async draftKey => { await closers.get(draftKey)?.() },
    open: draftKey => ctx.sidebarRight.openTab('markdown-studio', { params: { draftKey } }),
  })
  const disposeTab = ctx.effect(() => ctx.sidebarRightTabs.register({
    id: MARKDOWN_STUDIO_ID,
    kind: 'markdown-studio',
    title: () => studioLabel(null),
    guide: [{ id: 'markdown-studio', order: 40, title: () => 'Markdown 写作器', description: () => '写作器' }],
    multiple: true,
    keepMounted: true,
  }), 'markdown-studio: tab type')
  const folderId = MARKDOWN_STUDIO_ID + '/obsidian-folder'
  const disposeFolderTab = ctx.effect(() => ctx.sidebarRightTabs.register({
    id: folderId,
    kind: 'markdown-studio-obsidian-folder',
    title: () => 'Obsidian',
    keepMounted: true,
  }), 'markdown-studio: folder tab')
  const disposeFolderBody = ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: folderId },
    ({ useTabInfo }: { readonly useTabInfo: UseSidebarRightTabInfo }) => {
      const { tab } = useTabInfo()
      const sidebar = ctx.sidebarRight
      const tabs = useSyncExternalStore<ReturnType<typeof sidebar.openTabs.getSnapshot>>(sidebar.openTabs.subscribe, sidebar.openTabs.getSnapshot)
      const session = useSyncExternalStore<ReturnType<typeof sidebar.mounted.getSnapshot>>(sidebar.mounted.subscribe, sidebar.mounted.getSnapshot)
      const findWriter = () => existingWriter(sidebar.openTabs.getSnapshot(), sidebar.mounted.getSnapshot(), [...writers.keys()].reverse())
      const returnToDraft = () => {
        const writer = findWriter()
        if (!writer) return
        writers.get(writer.tabId)?.()
        sidebar.focus(writer.tabId)
      }
      return <ObsidianFolder tabId={tab.id} draftScope={tab.contentId} returnToDraft={existingWriter(tabs, session, []) ? returnToDraft : undefined}
        remote={markdownStudio} openHome={() => tab.actions.openTab('guide')} />
    },
  )), 'markdown-studio: folder body')
  const disposeFolderTitle = ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: folderId },
    ({ useTabInfo }: { readonly useTabInfo: UseSidebarRightTabInfo }) => {
      const { tab } = useTabInfo()
      return <TabTitle label={useVaultTitle(tab.id) ?? 'Obsidian'} />
    },
  )), 'markdown-studio: folder title')
  const disposeTitle = ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab.title', key: MARKDOWN_STUDIO_ID },
    ({ useTabInfo }: { readonly useTabInfo: UseSidebarRightTabInfo }) => <StudioTitleSlot registry={registry} useTabInfo={useTabInfo} />,
  )), 'markdown-studio: tab title')
  const disposeSlot = ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: MARKDOWN_STUDIO_ID },
    ({ useTabInfo }: { readonly useTabInfo: UseSidebarRightTabInfo }) => <StudioBody closers={closers} writers={writers} remote={markdownStudio} registry={registry} useTabInfo={useTabInfo} />,
  )), 'markdown-studio: tab body')
  const disposeClose = ctx.effect(() => ctx.sidebarRight.registerCloseHandler(
    'markdown-studio',
    (_sessionId, tab) => { void registry.releaseContent(tab.contentId).catch(() => undefined) },
  ), 'markdown-studio: closed tab cleanup')
  const disposeController = ctx.effect(() => {
    coordinator.start()
    return () => { coordinator.stop(); registry.stop() }
  }, 'markdown-studio: controllers')
  return async () => {
    await disposeController()
    await disposeClose()
    await disposeSlot()
    await disposeFolderTitle()
    await disposeFolderBody()
    await disposeFolderTab()
    await disposeTitle()
    await disposeTab()
    await disposeStyles()
    await disposeRemote()
  }
}
