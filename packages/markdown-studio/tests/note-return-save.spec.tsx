// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { expect, it, vi } from 'vitest'
import { NoteEditor } from '../src/client/NoteEditor.tsx'

it.each(['起稿第一段第二段', '起稿'])('preserves the latest text %s during a pending save across navigation', async (desired) => {
  const initial = { content: '起稿', revision: 'v1', identity: 'test-return-' + desired }
  let finish!: (reply: {ok: true; value: string}) => void
  const remote = { vaultOpen: vi.fn(), vaultList: vi.fn(), vaultSave: vi.fn(() =>
    new Promise<{ok: true; value: string}>(resolve => { finish = resolve })) }
  const show = () => render(<NoteEditor initial={initial} path="测试.md" remote={remote} draftScope="same-tab" />)
  const append = (container: HTMLElement, text: string) => {
    const editor = EditorView.findFromDOM(container.querySelector('.cm-content')!)!
    act(() => editor.dispatch({ changes: { from: editor.state.doc.length, insert: text } }))
  }
  const first = show()
  append(first.container, '第一段')
  fireEvent.click(screen.getByRole('button', { name: '保存到 Obsidian' }))
  first.unmount()
  const second = show()
  const editor = EditorView.findFromDOM(second.container.querySelector('.cm-content')!)!
  act(() => editor.dispatch({ changes: {from: 0, to: editor.state.doc.length, insert: desired} }))
  second.unmount()
  await act(async () => finish({ok: true, value: 'v2'}))
  const third = render(<NoteEditor initial={{ ...initial, revision: 'v2', content: '起稿第一段' }} path="测试.md" remote={remote} draftScope="same-tab" />)
  expect(third.container.querySelector('.cm-content')?.textContent).toBe(desired)
  third.unmount()
  sessionStorage.clear()
})
