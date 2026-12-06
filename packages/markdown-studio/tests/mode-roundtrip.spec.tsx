// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { describe, expect, it, vi } from 'vitest'
import { MarkdownStudioTab } from '../src/client/MarkdownStudioTab.tsx'

describe('source and WYSIWYG round trip', () => {
  it('preserves unsaved Markdown while switching modes', async () => {
    const viewState = {
      draft: {
        documentId: 'doc-1', revision: 1, stateVersion: 1, openRequestId: 1,
        path: null, title: '未命名', content: '# Start', dirty: true, updatedAt: 1,
      },
      error: null,
    }
    const controller = {
      registerBeforeClose: vi.fn(() => () => undefined),
      subscribe: vi.fn(() => () => undefined),
      getSnapshot: vi.fn(() => viewState),
      edit: vi.fn().mockResolvedValue(undefined),
    }
    const { container } = render(<MarkdownStudioTab openHome={() => {}} controller={controller as never} />)
    const editorElement = container.querySelector('.cm-editor')
    if (!(editorElement instanceof HTMLElement)) throw new Error('source editor missing')
    const source = EditorView.findFromDOM(editorElement)
    if (source === null) throw new Error('source view missing')
    const markdown = '# Heading\n\n> Quote\n\n- item\n\n`code` and [link](https://example.com)'

    act(() => source.dispatch({ changes: { from: 0, to: source.state.doc.length, insert: markdown } }))
    fireEvent.click(screen.getByRole('tab', { name: '阅读模式' }))
    await waitFor(() => expect(container.querySelector('.milkdown .ProseMirror')?.textContent).toContain('Heading'))
    fireEvent.click(screen.getByRole('tab', { name: '编辑模式' }))

    const returnedElement = container.querySelector('.cm-editor')
    if (!(returnedElement instanceof HTMLElement)) throw new Error('returned source editor missing')
    const returned = EditorView.findFromDOM(returnedElement)
    if (returned === null) throw new Error('returned source view missing')
    expect(returned.state.doc.toString()).toBe(markdown)
  })
})
