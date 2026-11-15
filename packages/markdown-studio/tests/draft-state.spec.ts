import { describe, expect, it } from 'vitest'
import { DraftState } from '../src/draft-state.ts'

function createState(maxContentBytes = 1024): DraftState {
  let id = 0
  let now = 1000
  return new DraftState({
    maxContentBytes,
    createId: () => `doc-${++id}`,
    now: () => ++now,
  })
}

describe('DraftState', () => {
  it('creates distinct documents for new and open requests', () => {
    const state = createState()

    const blank = state.newDocument({ content: '# New' })
    const opened = state.openDocument({ path: '/notes/a.md', content: '# Existing' })

    expect(blank.ok).toBe(true)
    expect(opened.ok).toBe(true)
    if (!blank.ok || !opened.ok) throw new Error('expected accepted document changes')
    expect(blank.snapshot.documentId).toBe('doc-2')
    expect(blank.snapshot.path).toBeNull()
    expect(blank.snapshot.dirty).toBe(true)
    expect(opened.snapshot.documentId).toBe('doc-3')
    expect(opened.snapshot.path).toBe('/notes/a.md')
    expect(opened.snapshot.dirty).toBe(false)
    expect(opened.snapshot.openRequestId).toBe(2)
  })

  it('accepts an edit only for the active document and revision', () => {
    const state = createState()
    const opened = state.openDocument({ path: '/notes/a.md', content: 'before' })
    if (!opened.ok) throw new Error('expected open to succeed')

    const accepted = state.update({
      documentId: opened.snapshot.documentId,
      expectedRevision: opened.snapshot.revision,
      title: '新标题',
      content: 'after',
    })
    const staleRevision = state.update({
      documentId: opened.snapshot.documentId,
      expectedRevision: opened.snapshot.revision,
      title: '丢失的标题',
      content: 'lost update',
    })
    const staleDocument = state.update({
      documentId: 'doc-old',
      expectedRevision: accepted.snapshot.revision,
      title: '错误文档',
      content: 'wrong document',
    })

    expect(accepted.ok).toBe(true)
    expect(accepted.snapshot.content).toBe('after')
    expect(accepted.snapshot.title).toBe('新标题')
    expect(accepted.snapshot.revision).toBe(opened.snapshot.revision + 1)
    expect(accepted.snapshot.dirty).toBe(true)
    expect(staleRevision).toMatchObject({ ok: false, reason: 'stale-revision' })
    expect(staleDocument).toMatchObject({ ok: false, reason: 'stale-document' })
    expect(state.snapshot().content).toBe('after')
  })

  it('marks saved only when no concurrent edit changed the revision', () => {
    const state = createState()
    const draft = state.newDocument({ content: 'one' })
    if (!draft.ok) throw new Error('expected new document to succeed')
    const preparedRevision = draft.snapshot.revision

    const edit = state.update({
      documentId: draft.snapshot.documentId,
      expectedRevision: preparedRevision,
      title: '保留标题',
      content: 'two',
    })
    const refused = state.markSaved({ expectedRevision: preparedRevision, path: '/notes/two.md' })
    const saved = state.markSaved({ expectedRevision: edit.snapshot.revision, path: '/notes/two.md' })

    expect(refused).toMatchObject({ ok: false, reason: 'stale-revision' })
    expect(refused.snapshot.dirty).toBe(true)
    expect(saved.ok).toBe(true)
    expect(saved.snapshot).toMatchObject({ dirty: false, path: '/notes/two.md', title: '保留标题', content: 'two' })
  })

  it('refuses content beyond the UTF-8 byte cap without changing state', () => {
    const state = createState(4)
    const before = state.snapshot()

    const result = state.newDocument({ content: '墙墙' })

    expect(result).toMatchObject({ ok: false, reason: 'too-large' })
    expect(state.snapshot()).toEqual(before)
  })
})
