import { describe, expect, it, vi } from 'vitest'
import { StudioControllerRegistry } from '../src/client/controller-registry.ts'

describe('StudioControllerRegistry', () => {
  it('releases the draft key bound to a closed tab content id', async () => {
    const remote = {
      snapshot: vi.fn().mockResolvedValue({ ok: true, value: {
        documentId: 'doc-1', revision: 0, stateVersion: 0, openRequestId: 0,
        path: null, title: '未命名', content: '', dirty: false, updatedAt: 0,
      } }),
      update: vi.fn(),
      activate: vi.fn(),
      release: vi.fn().mockResolvedValue({ ok: true, value: { draftKey: 'draft-a' } }),
      openRequest: vi.fn(),
    }
    const registry = new StudioControllerRegistry(remote)
    registry.get('draft-a', 'sidebar://markdown-studio/occurrence-a')

    await registry.releaseContent('sidebar://markdown-studio/occurrence-a')

    expect(remote.release).toHaveBeenCalledWith({ draftKey: 'draft-a' })
    registry.stop()
  })
})
