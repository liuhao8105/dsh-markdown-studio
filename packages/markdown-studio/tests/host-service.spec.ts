import { describe, expect, it, vi } from 'vitest'
import type { RecoveryDraft } from '../src/contracts.ts'
import { MarkdownStudioRuntime } from '../src/index.ts'

const recovered: RecoveryDraft = {
  version: 1,
  documentId: 'recovered-doc',
  revision: 7,
  path: '/notes/recovered.md',
  title: 'recovered.md',
  content: 'recovered content',
  dirty: true,
  updatedAt: 100,
}

describe('MarkdownStudioRuntime', () => {
  it('loads a recovery draft and preserves a load diagnostic without throwing', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({ draft: recovered, diagnostic: 'previous recovery warning' }),
      save: vi.fn().mockResolvedValue(undefined),
    }

    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    expect(runtime.snapshot()).toMatchObject({
      documentId: 'recovered-doc',
      content: 'recovered content',
      diagnostic: 'previous recovery warning',
    })
  })

  it('persists accepted client edits but not stale edits', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({ draft: recovered }),
      save: vi.fn().mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    const accepted = await runtime.update({ documentId: 'recovered-doc', expectedRevision: 7, content: 'next' })
    const stale = await runtime.update({ documentId: 'recovered-doc', expectedRevision: 7, content: 'lost' })

    expect(accepted).toMatchObject({ ok: true, snapshot: { content: 'next', revision: 8 } })
    expect(stale).toMatchObject({ ok: false, reason: 'stale-revision', snapshot: { content: 'next' } })
    expect(store.save).toHaveBeenCalledTimes(1)
    expect(store.save).toHaveBeenCalledWith(expect.objectContaining({ content: 'next', revision: 8 }))
  })

  it('captures persistence failure as a recoverable diagnostic', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({}),
      save: vi.fn().mockRejectedValue(new Error('disk full')),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    const result = await runtime.action({ action: 'new', content: 'kept in memory' })

    expect(result).toMatchObject({ ok: true, dirty: true })
    expect(runtime.snapshot()).toMatchObject({ content: 'kept in memory', diagnostic: '恢复草稿写入失败：disk full' })
  })
})
