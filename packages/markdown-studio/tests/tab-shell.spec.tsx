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
    subscribe: vi.fn(() => () => undefined),
    getSnapshot: vi.fn(() => view),
    edit: vi.fn().mockResolvedValue(undefined),
  }
}

describe('MarkdownStudioTab', () => {
  it('shows accessible mode controls without path or unsaved chrome', () => {
    render(<MarkdownStudioTab controller={controller() as never} />)

    expect(screen.getByRole('tab', { name: '源码' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: '所见即所得' }).getAttribute('aria-selected')).toBe('false')
    expect(screen.queryByText('/notes/a.md')).toBeNull()
    expect(screen.queryByText('未保存')).toBeNull()
    expect(screen.getByText('Writing')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /保存|选择/u })).toBeNull()
  })

  it('sends source edits to the controller after the debounce window', async () => {
    vi.useFakeTimers()
    const fake = controller()
    const { container } = render(<MarkdownStudioTab controller={fake as never} />)
    const editorElement = container.querySelector('.cm-editor')
    if (!(editorElement instanceof HTMLElement)) throw new Error('CodeMirror editor not rendered')
    const view = EditorView.findFromDOM(editorElement)
    if (view === null) throw new Error('CodeMirror view not found')

    act(() => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'edited' } })
    })
    expect(fake.edit).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(250) })

    expect(fake.edit).toHaveBeenCalledWith('edited')
    vi.useRealTimers()
  })

  it('shows a recoverable Remote error and switches mode without losing local content', () => {
    const fake = controller({ error: '连接暂时不可用' })
    render(<MarkdownStudioTab controller={fake as never} />)

    expect(screen.getByRole('alert').textContent).toContain('连接暂时不可用')
    fireEvent.click(screen.getByRole('tab', { name: '所见即所得' }))
    expect(screen.getByRole('tab', { name: '所见即所得' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByLabelText('所见即所得 Markdown 编辑器')).not.toBeNull()
  })
})
