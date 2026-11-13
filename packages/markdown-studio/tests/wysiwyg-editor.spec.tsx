// @vitest-environment jsdom
import { act, render, waitFor } from '@testing-library/react'
import { editorViewCtx } from '@milkdown/core'
import type { Editor } from '@milkdown/core'
import { getMarkdown } from '@milkdown/utils'
import { describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from '../src/client/ErrorBoundary.tsx'
import { WysiwygEditor } from '../src/client/WysiwygEditor.tsx'

describe('WysiwygEditor', () => {
  it('loads CommonMark and emits Markdown after a real ProseMirror edit', async () => {
    const onChange = vi.fn()
    let editor: Editor | undefined
    render(<WysiwygEditor value={'# Title\n\n- one\n- two'} onChange={onChange} onReady={value => { editor = value }} />)
    await waitFor(() => expect(editor).toBeDefined())
    if (editor === undefined) throw new Error('Milkdown editor not created')

    expect(editor.action(getMarkdown())).toContain('# Title')
    expect(editor.action(getMarkdown())).toContain('one')
    expect(editor.action(getMarkdown())).toContain('two')
    act(() => {
      editor?.action(ctx => {
        const view = ctx.get(editorViewCtx)
        view.dispatch(view.state.tr.insertText(' added', view.state.doc.content.size - 1))
      })
    })
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(onChange.mock.lastCall?.[0]).toContain('added')
  })

  it('replaces external Markdown without echoing it as a user edit', async () => {
    const onChange = vi.fn()
    let editor: Editor | undefined
    const { rerender } = render(<WysiwygEditor value="one" onChange={onChange} onReady={value => { editor = value }} />)
    await waitFor(() => expect(editor).toBeDefined())

    rerender(<WysiwygEditor value="two" onChange={onChange} onReady={value => { editor = value }} />)
    await waitFor(() => expect(editor?.action(getMarkdown()).trim()).toBe('two'))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('surfaces asynchronous editor creation failures through the Error Boundary', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const createEditor = vi.fn().mockRejectedValue(new Error('editor failed'))
    const { findByRole } = render(
      <ErrorBoundary>
        <WysiwygEditor value="" onChange={() => undefined} createEditor={createEditor} />
      </ErrorBoundary>,
    )

    expect((await findByRole('alert')).textContent).toContain('editor failed')
    consoleError.mockRestore()
  })
})
