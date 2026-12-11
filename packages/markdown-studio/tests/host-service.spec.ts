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

    expect(runtime.snapshot('tab-recovered')).toMatchObject({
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

    const accepted = await runtime.update('tab-a', { documentId: 'recovered-doc', expectedRevision: 7, title: '新标题', content: 'next' })
    const stale = await runtime.update('tab-a', { documentId: 'recovered-doc', expectedRevision: 7, title: '旧标题', content: 'lost' })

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
    const request = runtime.openRequest()
    expect(request).toMatchObject({ serial: 1 })
    if (request.draftKey === null) throw new Error('missing draft key')
    expect(runtime.snapshot(request.draftKey)).toMatchObject({ content: 'kept in memory', diagnostic: '恢复草稿写入失败：disk full' })
  })

  it('isolates live tabs and restores a closed draft once no tabs remain', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({}),
      save: vi.fn().mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    const first = runtime.snapshot('tab-a')
    await runtime.update('tab-a', {
      documentId: first.documentId,
      expectedRevision: first.revision,
      title: '第一篇',
      content: 'first article',
    })
    const second = runtime.snapshot('tab-b')

    expect(second.content).toBe('')
    expect(runtime.snapshot('tab-a').content).toBe('first article')

    await runtime.release('tab-a')
    expect(runtime.snapshot('tab-b').content).toBe('')
    await runtime.release('tab-b')
    expect(runtime.snapshot('tab-c')).toMatchObject({ content: 'first article', title: '第一篇' })
  })

  it('recovers after restart and show, while explicit new stays blank', async () => {
    let disk: RecoveryDraft | undefined
    const store = { load: async () => (disk === undefined ? {} : { draft: disk }), save: async (draft: RecoveryDraft) => { disk = draft } }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const first = runtime.snapshot('tab-a')
    await runtime.update('tab-a', { documentId: first.documentId, expectedRevision: first.revision, title: '草稿', content: '尚未归档' })
    await runtime.release('tab-a')
    expect(disk?.content).toBe('尚未归档')
    const restarted = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const shown = await restarted.action({ action: 'show' })
    expect(restarted.snapshot(shown.draftKey!).content).toBe('尚未归档')
    const blank = await restarted.action({ action: 'new', content: '' })
    expect(restarted.snapshot(blank.draftKey!).content).toBe('')
    await restarted.activate(blank.draftKey!)
    await restarted.release(blank.draftKey!)
    expect(disk?.content).toBe('尚未归档')
  })

  it('restores immediately when reopened before the close write finishes', async () => {
    let finish!: () => void
    const store = { load: async () => ({ draft: recovered }), save: vi.fn(() => new Promise<void>(resolve => { finish = resolve })) }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    runtime.snapshot('old-tab')
    const closing = runtime.release('old-tab')
    expect(runtime.snapshot('new-tab').content).toBe('recovered content')
    await Promise.resolve()
    finish()
    await closing
  })

  it('opens a recovery copy while leaving current draft, active target and disk unchanged', async () => {
    const store = { load: vi.fn().mockResolvedValue({ draft: recovered }), save: vi.fn().mockResolvedValue(undefined) }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    runtime.snapshot('source-tab')
    const current = await runtime.action({ action: 'new', content: '' })
    await runtime.activate(current.draftKey!)
    const before = runtime.snapshot(current.draftKey!)
    store.save.mockClear()
    expect(runtime.recoverDraft()).toEqual({ restored: true })
    const request = runtime.openRequest()
    expect(request.draftKey).not.toBe(current.draftKey)
    expect(runtime.snapshot(request.draftKey!)).toMatchObject({ content: 'recovered content', title: 'recovered.md', dirty: true })
    expect(runtime.snapshot(request.draftKey!).documentId).not.toBe(recovered.documentId)
    expect(runtime.snapshot(current.draftKey!)).toEqual(before)
    expect((await runtime.action({ action: 'save_current' })).draftKey).toBe(current.draftKey)
    expect(store.save).not.toHaveBeenCalled()
  })

  it('returns no recovery without changing the current draft or opening tabs', async () => {
    const store = { load: async () => ({}), save: vi.fn() }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const before = runtime.openRequest()
    expect(runtime.recoverDraft()).toEqual({ restored: false })
    expect(runtime.openRequest()).toEqual(before)
    expect(store.save).not.toHaveBeenCalled()
  })

  it('requests close for the active writer without deleting or replacing its draft', async () => {
    const store = { load: async () => ({}), save: vi.fn().mockResolvedValue(undefined) }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    expect(await runtime.action({ action: 'close' })).toMatchObject({ ok: false, reason: 'no-active-draft' })
    const opened = await runtime.action({ action: 'new', content: '保留文章' })
    const before = runtime.snapshot(opened.draftKey!)
    expect(await runtime.action({ action: 'close' })).toMatchObject({ ok: true, action: 'close', openWindow: false, draftKey: opened.draftKey })
    expect(runtime.openRequest()).toMatchObject({ draftKey: null, closeDraftKey: opened.draftKey })
    expect(runtime.snapshot(opened.draftKey!)).toEqual(before)
  })

  it('serializes disk writes so a slow old save cannot overwrite newer content', async () => {
    let finish!: () => void
    const store = {
      load: async () => ({}),
      save: vi.fn().mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve })).mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const draft = runtime.snapshot('tab-a')
    const first = runtime.update('tab-a', { documentId: draft.documentId, expectedRevision: 0, title: '稿', content: '一' })
    const second = runtime.update('tab-a', { documentId: draft.documentId, expectedRevision: 1, title: '稿', content: '二' })
    await Promise.resolve()
    expect(store.save).toHaveBeenCalledTimes(1)
    finish()
    await Promise.all([first, second])
    expect(store.save).toHaveBeenLastCalledWith(expect.objectContaining({ content: '二' }))
  })

  it('routes model actions to a new keyed draft and later save actions to the active tab', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({}),
      save: vi.fn().mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    const opened = await runtime.action({ action: 'new', title: '新文章', content: '# 新文章' })
    const request = runtime.openRequest()

    expect(request.serial).toBe(1)
    expect(request.draftKey).toBe(opened.draftKey)
    if (request.draftKey === null) throw new Error('missing draft key')
    expect(runtime.snapshot(request.draftKey)).toMatchObject({ title: '新文章', content: '# 新文章' })

    runtime.activate(request.draftKey)
    const prepared = await runtime.action({ action: 'prepare_save' })
    expect(prepared).toMatchObject({ content: '# 新文章', draftKey: request.draftKey })
  })

  it('returns the complete current visible draft when save has no explicit content target', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({}),
      save: vi.fn().mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const first = runtime.snapshot('tab-a')
    const second = runtime.snapshot('tab-b')
    await runtime.update('tab-a', {
      documentId: first.documentId,
      expectedRevision: first.revision,
      title: '第一篇',
      content: 'first article',
    })
    await runtime.update('tab-b', {
      documentId: second.documentId,
      expectedRevision: second.revision,
      title: '当前文章',
      content: 'complete current editor content',
    })
    await runtime.activate('tab-a')
    await runtime.activate('tab-b')

    const prepared = await runtime.action({ action: 'save_current' })

    expect(prepared).toMatchObject({
      action: 'save_current',
      title: '当前文章',
      content: 'complete current editor content',
      draftKey: 'tab-b',
    })
  })

  it('does not request a new writing tab while preparing the active draft for saving', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({}),
      save: vi.fn().mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    await runtime.action({ action: 'new', content: 'current content' })
    const before = runtime.openRequest()

    await runtime.action({ action: 'save_current' })

    expect(runtime.openRequest()).toEqual(before)
  })

  it('preserves a closed article and restores it when the writer is opened again', async () => {
    const store = {
      load: vi.fn().mockResolvedValue({ draft: recovered }),
      save: vi.fn().mockResolvedValue(undefined),
    }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    runtime.snapshot('old-tab')
    await runtime.release('old-tab')
    store.save.mockClear()
    await runtime.activate('new-tab')

    expect(store.save).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'recovered content', path: '/notes/recovered.md' }))
  })
})

describe('formatted save', () => {
  it('updates the original active draft without opening a tab and refuses changed drafts', async () => {
    const store = { load: vi.fn().mockResolvedValue({}), save: vi.fn().mockResolvedValue(undefined) }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const opened = await runtime.action({ action: 'new', title: '测试稿', content: '## 小标题\n原文' })
    const saved = await runtime.action({ action: 'save_current' })
    if (saved.draftKey === undefined) throw new Error("missing draft key")
    const finish = {
      action: 'mark_saved',
      draft_key: saved.draftKey,
      document_id: saved.documentId,
      expected_revision: saved.revision,
      content: '**小标题**\n\n原文',
      file_path: '/notes/layout.md',
    }

    await runtime.activate('other-tab')
    expect(await runtime.action(finish)).toMatchObject({ ok: false, reason: 'inactive-draft' })
    await runtime.activate(saved.draftKey!)
    expect(await runtime.action(finish)).toMatchObject({ ok: true, documentId: saved.documentId, revision: saved.revision + 1, dirty: false, openWindow: false })
    expect(runtime.snapshot(saved.draftKey!)).toMatchObject({ title: '测试稿', content: finish.content, path: finish.file_path, dirty: false })
    expect(runtime.openRequest().serial).toBe(opened.openRequestId)
    expect(store.save).toHaveBeenLastCalledWith(expect.objectContaining({ content: finish.content, dirty: false }))
    expect(await runtime.action({ ...finish, content: '旧修订的排版' })).toMatchObject({ ok: false, reason: 'stale-revision' })
    expect(runtime.snapshot(saved.draftKey!).content).toBe(finish.content)
  })
})
