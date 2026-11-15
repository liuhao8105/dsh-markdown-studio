// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import {
  continueList,
  indentList,
  insertLink,
  toggleBold,
  toggleItalic,
} from '../src/client/markdown-editing.ts'

function mount(doc: string, anchor: number, head = anchor): EditorView {
  const parent = document.createElement('div')
  document.body.appendChild(parent)
  return new EditorView({
    parent,
    state: EditorState.create({ doc, selection: { anchor, head } }),
  })
}

describe('markdown editing keys', () => {
  it('continues an unordered list on Enter', () => {
    const view = mount('- 一项', 4)
    try {
      expect(continueList(view)).toBe(true)
      expect(view.state.doc.toString()).toBe('- 一项\n- ')
    } finally {
      view.destroy()
    }
  })

  it('increments ordered list numbers', () => {
    const view = mount('1. 一', 4)
    try {
      expect(continueList(view)).toBe(true)
      expect(view.state.doc.toString()).toBe('1. 一\n2. ')
    } finally {
      view.destroy()
    }
  })

  it('adds a fresh task checkbox for task lists', () => {
    const view = mount('- [ ] 任务', 8)
    try {
      expect(continueList(view)).toBe(true)
      expect(view.state.doc.toString()).toBe('- [ ] 任务\n- [ ] ')
    } finally {
      view.destroy()
    }
  })

  it('exits the list when Enter is pressed on an empty item', () => {
    const view = mount('- ', 2)
    try {
      expect(continueList(view)).toBe(true)
      expect(view.state.doc.toString()).toBe('')
    } finally {
      view.destroy()
    }
  })

  it('wraps the selection in bold markers', () => {
    const view = mount('文字', 0, 2)
    try {
      toggleBold(view as never)
      expect(view.state.doc.toString()).toBe('**文字**')
    } finally {
      view.destroy()
    }
  })

  it('wraps the selection in italic markers', () => {
    const view = mount('文字', 0, 2)
    try {
      toggleItalic(view as never)
      expect(view.state.doc.toString()).toBe('*文字*')
    } finally {
      view.destroy()
    }
  })

  it('inserts a link and selects the placeholder address', () => {
    const view = mount('文字', 0, 2)
    try {
      insertLink(view as never)
      expect(view.state.doc.toString()).toBe('[文字](url)')
      const selected = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)
      expect(selected).toBe('url')
    } finally {
      view.destroy()
    }
  })

  it('indents and outdents the current line by two spaces', () => {
    const view = mount('- 项', 2)
    try {
      expect(indentList(view, 1)).toBe(true)
      expect(view.state.doc.toString()).toBe('  - 项')
      expect(indentList(view, -1)).toBe(true)
      expect(view.state.doc.toString()).toBe('- 项')
    } finally {
      view.destroy()
    }
  })
})
