// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { describe, expect, it, vi } from 'vitest'
import { SourceEditor } from '../src/client/SourceEditor.tsx'

describe('SourceEditor', () => {
  it('renders the supplied Markdown and reports real CodeMirror document changes', () => {
    const onChange = vi.fn()
    const { container } = render(<SourceEditor value="# Title" onChange={onChange} />)
    const editorElement = container.querySelector('.cm-editor')
    if (!(editorElement instanceof HTMLElement)) throw new Error('CodeMirror editor not rendered')
    const view = EditorView.findFromDOM(editorElement)
    if (view === null) throw new Error('CodeMirror view not found')

    expect(view.state.doc.toString()).toBe('# Title')

    act(() => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'Changed' } })
    })

    expect(onChange).toHaveBeenLastCalledWith('Changed')
  })

  it('applies an external document replacement without echoing it as a user edit', () => {
    const onChange = vi.fn()
    const { container, rerender } = render(<SourceEditor value="one" onChange={onChange} />)

    rerender(<SourceEditor value="two" onChange={onChange} />)

    const editorElement = container.querySelector('.cm-editor')
    if (!(editorElement instanceof HTMLElement)) throw new Error('CodeMirror editor not rendered')
    const view = EditorView.findFromDOM(editorElement)
    if (view === null) throw new Error('CodeMirror view not found')
    expect(view.state.doc.toString()).toBe('two')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('uses native selection without the CodeMirror overlay', () => {
    render(<SourceEditor value="select me" onChange={vi.fn()} />)

    const installedStyles = document.head.textContent ?? ''
    expect(installedStyles).toContain('.cm-selectionLayer {display: none;}')
    expect(installedStyles).toContain('.cm-line ::selection {background-color: revert !important;}')
    expect(installedStyles).not.toContain('--dsw-alias-bg-document-selection')
  })

  it('pastes Markdown from text/plain and ignores clipboard HTML styling', () => {
    const onChange = vi.fn()
    const { container } = render(<SourceEditor value="" onChange={onChange} />)
    const editorElement = container.querySelector('.cm-editor')
    if (!(editorElement instanceof HTMLElement)) throw new Error('CodeMirror editor not rendered')
    const view = EditorView.findFromDOM(editorElement)
    if (view === null) throw new Error('CodeMirror view not found')
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: {
        getData: (type: string) => type === 'text/plain'
          ? '# 原标题\n\n**保留 Markdown**'
          : type === 'text/html' ? '<h1 style="background:red">原标题</h1>' : '',
      },
    })

    act(() => { view.contentDOM.dispatchEvent(event) })

    expect(view.state.doc.toString()).toBe('# 原标题\n\n**保留 Markdown**')
    expect(view.state.doc.toString()).not.toContain('style=')
    expect(onChange).toHaveBeenLastCalledWith('# 原标题\n\n**保留 Markdown**')
  })
})
