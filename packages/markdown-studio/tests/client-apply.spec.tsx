import { describe, expect, it, vi } from 'vitest'
import { apply, existingWriter, inject, MARKDOWN_STUDIO_ID } from '../src/client/index.tsx'
import { TYPERT_REMOTE } from '../src/remote-client.ts'

describe('client plugin apply', () => {
  it('mounts its own Remote namespace without creating a static startup dependency', () => {
    expect(inject).not.toContain('remote.markdownStudio')
  })

  it('releases the Remote contribution when its namespace did not activate', async () => {
    const disposeRemote = vi.fn().mockResolvedValue(undefined)
    const ctx = {
      remote: { $mount: vi.fn().mockResolvedValue(disposeRemote) },
      get: vi.fn().mockReturnValue(undefined),
    }

    await expect(apply(ctx as never)).rejects.toThrow('Remote namespace did not activate')
    expect(disposeRemote).toHaveBeenCalledOnce()
  })

  it('mounts its Remote and registers one official right-sidebar tab body', async () => {
    const disposeRemote = vi.fn().mockResolvedValue(undefined)
    const disposeTab = vi.fn()
    const disposeSlot = vi.fn()
    const disposeTitleSlot = vi.fn()
    const disposeGuideSlot = vi.fn()
    const definitions: Record<string, unknown>[] = []
    const slotRegistrations: Record<string, unknown>[] = []
    const remote = {
      $mount: vi.fn().mockResolvedValue(disposeRemote),
      markdownStudio: {
        snapshot: vi.fn().mockResolvedValue({ ok: true, value: {
          documentId: 'doc-1', revision: 0, stateVersion: 0, openRequestId: 0,
          path: null, title: '未命名', content: '', dirty: false, updatedAt: 0,
        } }),
        update: vi.fn(),
      },
    }
    const ctx: Record<string, unknown> = {
      remote,
      get: vi.fn((service: string) => service === 'remote.markdownStudio' ? remote.markdownStudio : undefined),
      effect: vi.fn((activate: () => unknown) => {
        const cleanup = activate()
        return vi.fn(async () => {
          if (typeof cleanup === 'function') await cleanup()
        })
      }),
      sidebarRight: {
        openTab: vi.fn(),
        registerCloseHandler: vi.fn(() => vi.fn()),
        openTabs: { getSnapshot: vi.fn(() => []), subscribe: vi.fn(() => vi.fn()) },
        mounted: { getSnapshot: vi.fn(() => 'session-a'), subscribe: vi.fn(() => vi.fn()) },
      },
      sidebarRightTabs: {
        register: vi.fn((value: Record<string, unknown>) => { definitions.push(value); return disposeTab }),
      },
      slots: {
        inject: vi.fn((name: string, install: () => unknown) => {
          install()
          return name === 'sidebar.right.pane.tab.title'
            ? disposeTitleSlot
            : name === 'sidebar.right.tab.guide' ? disposeGuideSlot : disposeSlot
        }),
        register: vi.fn((value: Record<string, unknown>) => { slotRegistrations.push(value); return vi.fn() }),
      },
    }

    const dispose = await apply(ctx as never)

    expect(remote.$mount).toHaveBeenCalledWith(TYPERT_REMOTE)
    expect(ctx.get).toHaveBeenCalledWith('remote.markdownStudio')
    const [definition, folder] = definitions
    expect(folder).toMatchObject({ kind: 'markdown-studio-obsidian-folder', keepMounted: true })
    expect(slotRegistrations).toContainEqual({ name: 'sidebar.right.pane.tab', key: folder?.id })
    expect(definition).toMatchObject({ id: MARKDOWN_STUDIO_ID, kind: 'markdown-studio', multiple: true, keepMounted: true })
    expect(slotRegistrations).toContainEqual({ name: 'sidebar.right.pane.tab', key: MARKDOWN_STUDIO_ID })
    expect(slotRegistrations).toContainEqual({ name: 'sidebar.right.pane.tab.title', key: MARKDOWN_STUDIO_ID })
    expect(slotRegistrations.find(slot => slot.name === 'sidebar.right.tab.guide')).toBeUndefined()
    expect(definition?.title).toBeTypeOf('function')
    const guide = definition?.guide as Array<{ description: () => string }> | undefined
    expect(guide?.[0]?.description()).toBe('写作器')

    await dispose()
    expect(disposeSlot).toHaveBeenCalledTimes(2)
    expect(disposeTitleSlot).toHaveBeenCalledTimes(2)
    expect(disposeGuideSlot).not.toHaveBeenCalled()
    expect(disposeTab).toHaveBeenCalledTimes(2)
    expect(disposeRemote).toHaveBeenCalledOnce()
  })
})

it('returns to an existing writer of the current session, preferring the last visited tab', () => {
  const first = { tabId: 'first', sessionId: 'here', kind: 'markdown-studio' }
  const second = { ...first, tabId: 'second' }
  const other = { ...first, tabId: 'foreign', sessionId: 'elsewhere' }
  const folder = { ...first, tabId: 'folder', kind: 'markdown-studio-obsidian-folder' }
  const tabs = [first, second, other, folder]
  expect(existingWriter(tabs, 'here', ['foreign', 'first'])).toBe(first)
  expect(existingWriter(tabs, 'here', ['closed'])).toBe(second)
  expect(existingWriter([other, folder], 'here', [])).toBeUndefined()
})
