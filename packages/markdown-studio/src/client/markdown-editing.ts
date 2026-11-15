import { EditorSelection } from '@codemirror/state'
import type { StateCommand } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import type { EditorView } from '@codemirror/view'

function wrap(marker: string): StateCommand {
  return ({ state, dispatch }) => {
    if (state.readOnly) return false
    const changes = state.changeByRange(range => {
      const selected = state.sliceDoc(range.from, range.to)
      if (selected.length === 0) {
        return {
          changes: { from: range.from, insert: marker + marker },
          range: EditorSelection.cursor(range.from + marker.length),
        }
      }
      return {
        changes: { from: range.from, to: range.to, insert: marker + selected + marker },
        range: EditorSelection.range(range.from + marker.length, range.to + marker.length),
      }
    })
    dispatch(state.update(changes, { scrollIntoView: true, userEvent: 'input' }))
    return true
  }
}

/** Cmd/Ctrl+B：粗体。 */
export const toggleBold = wrap('**')

/** Cmd/Ctrl+I：斜体。 */
export const toggleItalic = wrap('*')

/** Cmd/Ctrl+K：链接，选中文字填进中括号并把光标放到地址处。 */
export const insertLink: StateCommand = ({ state, dispatch }) => {
  const changes = state.changeByRange(range => {
    const selected = state.sliceDoc(range.from, range.to) || '链接文字'
    const insert = `[${selected}](url)`
    const urlStart = range.from + selected.length + 3
    return {
      changes: { from: range.from, to: range.to, insert },
      range: EditorSelection.range(urlStart, urlStart + 3),
    }
  })
  dispatch(state.update(changes, { scrollIntoView: true, userEvent: 'input' }))
  return true
}

/**
 * 回车续列表：保持缩进与标记，有序列表递增，任务列表补 `[ ] `。
 * 空列表项回车时退出列表，与 Obsidian 一致。
 */
export function continueList(view: EditorView): boolean {
  const { state } = view
  const range = state.selection.main
  if (!range.empty) return false
  const line = state.doc.lineAt(range.from)
  if (range.from !== line.to) return false
  const match = /^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\]\s+)?/.exec(line.text)
  if (match === null) return false
  const indent = match[1] ?? ''
  const marker = match[2] ?? ''
  const gap = match[3] ?? ''
  const task = match[4] ?? ''
  const content = line.text.slice(match[0].length)
  if (content.trim().length === 0 && task.length === 0) {
    view.dispatch({ changes: { from: line.from, to: line.to }, selection: { anchor: line.from } })
    return true
  }
  let next = marker
  if (/^\d/.test(marker)) next = String(Number.parseInt(marker, 10) + 1) + marker.slice(-1)
  const prefix = `\n${indent}${next}${gap}${task.length > 0 ? '[ ] ' : ''}`
  view.dispatch({ changes: { from: range.from, insert: prefix }, selection: { anchor: range.from + prefix.length } })
  return true
}

/** Tab / Shift+Tab：缩进或反缩进当前行 2 个空格。 */
export function indentList(view: EditorView, direction: 1 | -1): boolean {
  const { state } = view
  const range = state.selection.main
  const line = state.doc.lineAt(range.from)
  if (direction > 0) {
    view.dispatch({
      changes: { from: line.from, insert: '  ' },
      selection: { anchor: range.from + 2, head: range.to + 2 },
    })
    return true
  }
  const indent = /^ {1,2}/.exec(line.text)
  if (indent === null) return false
  const shift = Math.min(indent[0].length, 2)
  view.dispatch({
    changes: { from: line.from, to: line.from + shift },
    selection: {
      anchor: Math.max(line.from, range.from - shift),
      head: Math.max(line.from, range.to - shift),
    },
  })
  return true
}

/** Obsidian 风格的核心编辑按键。 */
export const markdownEditing = keymap.of([
  { key: 'Mod-b', run: toggleBold },
  { key: 'Mod-i', run: toggleItalic },
  { key: 'Mod-k', run: insertLink },
  { key: 'Enter', run: continueList },
  { key: 'Tab', run: view => indentList(view, 1) },
  { key: 'Shift-Tab', run: view => indentList(view, -1) },
])
