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
    recoverDraft: vi.fn().mockResolvedValue(true),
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
    expect(screen.queryByRole('button', { name: /^保存$|选择/u })).toBeNull()
  })

  it('places undo, redo and recovery to the right of the mode controls', () => {
    render(<MarkdownStudioTab openHome={() => {}} controller={controller() as never} />)
    const reading = screen.getByRole('tab', { name: '阅读模式' })
    const button = screen.getByRole('button', { name: '恢复上次保存' })
    const undo = screen.getByRole('button', { name: '撤销' })
    const redo = screen.getByRole('button', { name: '重做' })
    expect(reading.parentElement?.nextElementSibling).toBe(undo)
    expect(undo.nextElementSibling).toBe(redo)
    expect(redo.nextElementSibling).toBe(button)
    expect(button.textContent).toBe('')
    expect(button.querySelector('svg')?.getAttribute('stroke-width')).toBe('1.8')
    expect(button.getAttribute('data-studio-hint')).toBe('恢复上次保存')
    expect(button.classList.contains('markdownStudioMode')).toBe(true)
    expect(button.hasAttribute('title')).toBe(false)
  })

  it('requests recovery once while busy and never edits the current content', async () => {
    const fake = controller()
    let finish!: (value: boolean) => void
    fake.recoverDraft.mockImplementationOnce(() => new Promise<boolean>(resolve => { finish = resolve }))
    render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const button = screen.getByRole('button', { name: '恢复上次保存' }) as HTMLButtonElement
    fireEvent.click(button)
    fireEvent.click(button)
    expect(fake.recoverDraft).toHaveBeenCalledTimes(1)
    expect(button.disabled).toBe(true)
    await act(async () => { finish(true) })
    expect(screen.getByRole('status').textContent).toContain('当前内容已保留')
    expect(fake.edit).not.toHaveBeenCalled()
    expect(button.disabled).toBe(false)
  })

  it('reports a missing recovery without changing the current content', async () => {
    const fake = controller()
    fake.recoverDraft.mockResolvedValue(false)
    render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '恢复上次保存' })) })
    expect(screen.getByRole('status').textContent).toBe('暂无可恢复的草稿。')
    expect(fake.edit).not.toHaveBeenCalled()
  })

  it('shows a recovery error and enables a retry without changing current content', async () => {
    const fake = controller()
    fake.recoverDraft.mockRejectedValueOnce(new Error('连接失败'))
    render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const button = screen.getByRole('button', { name: '恢复上次保存' }) as HTMLButtonElement
    await act(async () => { fireEvent.click(button) })
    expect(screen.getByRole('alert').textContent).toBe('连接失败')
    expect(button.disabled).toBe(false)
    expect(fake.edit).not.toHaveBeenCalled()
  })

  it('undoes and redoes actual source edits via button and shortcuts across mode switches', async () => {
    const fake = controller()
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!
    act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: '新内容' } }))
    fireEvent.click(screen.getByRole('button', { name: '撤销' }))
    expect(view.state.doc.toString()).toBe('# A')
    fireEvent.keyDown(container.querySelector('.cm-content')!, { key: 'z', metaKey: true, shiftKey: true })
    expect(view.state.doc.toString()).toBe('新内容')
    fireEvent.click(screen.getByRole('tab', { name: '阅读模式' }))
    fireEvent.click(screen.getByRole('tab', { name: '编辑模式' }))
    const next = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!
    fireEvent.keyDown(container.querySelector('.cm-content')!, { key: 'z', ctrlKey: true })
    expect(next.state.doc.toString()).toBe('# A')
  })

  it('redoes via toolbar and disables redo when a new edit branches history', () => {
    const fake = controller()
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={fake as never} />)
    const editor = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!
    const undo = screen.getByRole('button', { name: '撤销' }) as HTMLButtonElement
    const redo = screen.getByRole('button', { name: '重做' }) as HTMLButtonElement
    expect(undo.disabled).toBe(true)
    expect(redo.disabled).toBe(true)
    act(() => editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: 'first' } }))
    fireEvent.click(undo)
    expect(redo.disabled).toBe(false)
    fireEvent.click(redo)
    expect(editor.state.doc.toString()).toBe('first')
    expect(redo.disabled).toBe(true)
    fireEvent.click(undo)
    act(() => editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: 'new edit' } }))
    expect(redo.disabled).toBe(true)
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
