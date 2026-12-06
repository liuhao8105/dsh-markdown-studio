// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { describe, expect, it, vi } from 'vitest'
import { MarkdownStudioTab } from '../src/client/MarkdownStudioTab.tsx'

function controller(overrides: Record<string, unknown> = {}) {
  const view = {
    draft: {
      documentId: 'doc-1', revision: 2, stateVersion: 3, openRequestId: 1,
      path: '/notes/a.md', title: 'a.md', content: '# A', dirty: true, updatedAt: 100,
    },
    error: null,
    ...overrides,
  }
  return {
    registerBeforeClose: vi.fn((_flush: () => void) => () => undefined),
    subscribe: vi.fn(() => () => undefined),
    getSnapshot: vi.fn(() => view),
    edit: vi.fn().mockResolvedValue(undefined),
  }
}

describe('MarkdownStudioTab', () => {
  it('shows accessible mode controls without path or unsaved chrome', () => {
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={controller() as never} />)

    const title = screen.getByRole('textbox', { name: '标题' })
    const editor = container.querySelector('.markdownStudioEditor')
    expect((title as HTMLInputElement).value).toBe('a')
    expect(editor).not.toBeNull()
    expect(title.compareDocumentPosition(editor as Node) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
    expect(screen.getByRole('tab', { name: '编辑模式' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: '阅读模式' }).getAttribute('aria-selected')).toBe('false')
    expect(screen.queryByText('/notes/a.md')).toBeNull()
    expect(screen.queryByText('未保存')).toBeNull()
    expect(screen.getByText('Writing')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /保存|选择/u })).toBeNull()
  })

  it('sends source edits to the controller after the debounce window', async () => {
    vi.useFakeTimers()
    const fake = controller()
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const editorElement = container.querySelector('.cm-editor')
    if (!(editorElement instanceof HTMLElement)) throw new Error('CodeMirror editor not rendered')
    const view = EditorView.findFromDOM(editorElement)
    if (view === null) throw new Error('CodeMirror view not found')

    act(() => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'edited' } })
    })
    expect(fake.edit).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(250) })

    expect(fake.edit).toHaveBeenCalledWith({ title: 'a', content: 'edited' })
    vi.useRealTimers()
  })

  it('flushes the latest editor content immediately when focus leaves the writing window', () => {
    vi.useFakeTimers()
    const fake = controller()
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const editorElement = container.querySelector('.cm-editor')
    const contentElement = container.querySelector('.cm-content')
    if (!(editorElement instanceof HTMLElement)) throw new Error('CodeMirror editor not rendered')
    if (!(contentElement instanceof HTMLElement)) throw new Error('CodeMirror content not rendered')
    const view = EditorView.findFromDOM(editorElement)
    if (view === null) throw new Error('CodeMirror view not found')

    act(() => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'save this exact text' } })
    })
    expect(fake.edit).not.toHaveBeenCalled()

    fireEvent.blur(contentElement, { relatedTarget: document.body })

    expect(fake.edit).toHaveBeenCalledWith({ title: 'a', content: 'save this exact text' })
    vi.useRealTimers()
  })

  it('flushes a last edit before debounce when the close handler runs', () => {
    vi.useFakeTimers()
    const fake = controller()
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const element = container.querySelector('.cm-editor') as HTMLElement
    const editor = EditorView.findFromDOM(element)!
    act(() => editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: '关闭前最后一笔' } }))
    expect(fake.edit).not.toHaveBeenCalled()
    const flush = fake.registerBeforeClose.mock.calls[0]![0] as unknown as () => void
    act(() => flush())
    expect(fake.edit).toHaveBeenCalledWith({ title: 'a', content: '关闭前最后一笔' })
    vi.useRealTimers()
  })

  it('edits the inline title as a separate default-size row', async () => {
    vi.useFakeTimers()
    const fake = controller()
    render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)

    const title = screen.getByRole('textbox', { name: '标题' })
    expect(title.className).toContain('markdownStudioDocumentTitle')
    fireEvent.change(title, { target: { value: '新的标题' } })
    await act(async () => { await vi.advanceTimersByTimeAsync(250) })

    expect(fake.edit).toHaveBeenCalledWith({ title: '新的标题', content: '# A' })
    vi.useRealTimers()
  })

  it('shows a recoverable Remote error and switches mode without losing local content', () => {
    const fake = controller({ error: '连接暂时不可用' })
    render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)

    expect(screen.getByRole('alert').textContent).toContain('连接暂时不可用')
    fireEvent.click(screen.getByRole('tab', { name: '阅读模式' }))
    expect(screen.getByRole('tab', { name: '阅读模式' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByLabelText('Markdown 阅读模式正文')).not.toBeNull()
  })
})
