import { describe, expect, it, vi } from 'vitest'
import { apply, inject, MARKDOWN_STUDIO_ID } from '../src/client/index.tsx'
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
    let definition: Record<string, unknown> | undefined
    let slotRegistration: Record<string, unknown> | undefined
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
      sidebarRight: { openTab: vi.fn() },
      sidebarRightTabs: {
        register: vi.fn((value: Record<string, unknown>) => { definition = value; return disposeTab }),
      },
      slots: {
        inject: vi.fn((_name: string, install: () => unknown) => { install(); return disposeSlot }),
        register: vi.fn((value: Record<string, unknown>) => { slotRegistration = value; return vi.fn() }),
      },
    }

    const dispose = await apply(ctx as never)

    expect(remote.$mount).toHaveBeenCalledWith(TYPERT_REMOTE)
    expect(ctx.get).toHaveBeenCalledWith('remote.markdownStudio')
    expect(definition).toMatchObject({ id: MARKDOWN_STUDIO_ID, kind: 'markdown-studio', keepMounted: true })
    expect(slotRegistration).toMatchObject({ name: 'sidebar.right.pane.tab', key: MARKDOWN_STUDIO_ID })

    await dispose()
    expect(disposeSlot).toHaveBeenCalledOnce()
    expect(disposeTab).toHaveBeenCalledOnce()
    expect(disposeRemote).toHaveBeenCalledOnce()
  })
})
