import { describe, expect, it } from 'vitest'
import { DraftState } from '../src/draft-state.ts'
import { StudioActionError, dispatchStudioAction } from '../src/tool.ts'

function state(): DraftState {
  let id = 0
  return new DraftState({ maxContentBytes: 1024, createId: () => `doc-${++id}`, now: () => 1000 })
}

describe('markdown_studio action dispatcher', () => {
  it('shows, creates, and opens drafts without reading a file itself', () => {
    const draft = state()

    const shown = dispatchStudioAction(draft, { action: 'show' })
    const created = dispatchStudioAction(draft, { action: 'new', content: '# New' })
    const opened = dispatchStudioAction(draft, {
      action: 'open',
      file_path: '/notes/existing.md',
      content: '# Existing',
    })

    expect(shown).toMatchObject({ ok: true, action: 'show', openRequestId: 1 })
    expect(created).toMatchObject({ ok: true, action: 'new', path: null, dirty: true })
    expect(opened).toMatchObject({
      ok: true,
      action: 'open',
      path: '/notes/existing.md',
      dirty: false,
      title: 'existing.md',
    })
  })

  it('returns full content only when preparing a model-controlled save', () => {
    const draft = state()
    dispatchStudioAction(draft, { action: 'new', content: 'private body' })

    const status = dispatchStudioAction(draft, { action: 'status' })
    const prepared = dispatchStudioAction(draft, { action: 'prepare_save' })

    expect(status).not.toHaveProperty('content')
    expect(prepared).toMatchObject({
      ok: true,
      action: 'prepare_save',
      content: 'private body',
      dirty: true,
    })
  })

  it('prepares an unsaved active draft for direct file writing without opening another window', () => {
    const draft = state()
    dispatchStudioAction(draft, { action: 'new', content: 'current editor body' })

    const prepared = dispatchStudioAction(draft, { action: 'save_current' })

    expect(prepared).toMatchObject({
      action: 'save_current',
      content: 'current editor body',
      path: null,
      openWindow: false,
      requiresPath: true,
    })
  })

  it('reuses the active document path when saving an opened file directly', () => {
    const draft = state()
    dispatchStudioAction(draft, {
      action: 'open',
      file_path: '/notes/current.md',
      content: 'opened editor body',
    })

    const prepared = dispatchStudioAction(draft, { action: 'save_current' })

    expect(prepared).toMatchObject({
      path: '/notes/current.md',
      openWindow: false,
      requiresPath: false,
    })
  })

  it('keeps a conversation title for an untitled document after saving', () => {
    const draft = state()
    const created = dispatchStudioAction(draft, { action: 'new', title: '对话标题', content: '' })
    const saved = dispatchStudioAction(draft, {
      action: 'mark_saved',
      file_path: '/notes/file-name.md',
      expected_revision: created.revision,
    })

    expect(created).toMatchObject({ ok: true, title: '对话标题' })
    expect(saved).toMatchObject({ ok: true, title: '对话标题', path: '/notes/file-name.md' })
  })

  it('keeps dirty when mark_saved uses a stale revision', () => {
    const draft = state()
    const created = dispatchStudioAction(draft, { action: 'new', content: 'one' })
    dispatchStudioAction(draft, { action: 'new', content: 'two' })

    const refused = dispatchStudioAction(draft, {
      action: 'mark_saved',
      file_path: '/notes/two.md',
      expected_revision: created.revision,
    })

    expect(refused).toMatchObject({ ok: false, reason: 'stale-revision', dirty: true })
  })

  it.each([
    [{ action: 'open', file_path: '/notes/a.md' }, 'open 需要 content'],
    [{ action: 'open', file_path: '   ', content: 'x' }, 'file_path 不能为空'],
    [{ action: 'mark_saved', file_path: '/notes/a.md' }, 'mark_saved 需要 expected_revision'],
    [{ action: 'unknown' }, '不支持的 action'],
  ])('rejects invalid action arguments: %j', (args, message) => {
    expect(() => dispatchStudioAction(state(), args as never)).toThrowError(StudioActionError)
    expect(() => dispatchStudioAction(state(), args as never)).toThrow(message)
  })
})
