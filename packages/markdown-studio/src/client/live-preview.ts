import { RangeSetBuilder } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'

const hidden = Decoration.replace({})

class TextWidget extends WidgetType {
  constructor(readonly text: string, readonly className: string) {
    super()
  }

  eq(other: TextWidget): boolean {
    return other.text === this.text && other.className === this.className
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span')
    span.className = this.className
    span.textContent = this.text
    return span
  }
}

interface Span {
  from: number
  to: number
}

/** 光标所在的行显示源码，与 Obsidian Live Preview 一致。 */
function activeLines(view: EditorView): Set<number> {
  const active = new Set<number>()
  for (const range of view.state.selection.ranges) {
    const from = view.state.doc.lineAt(range.from).number
    const to = view.state.doc.lineAt(range.to).number
    for (let n = from; n <= to; n += 1) active.add(n)
  }
  return active
}

function overlaps(used: readonly Span[], from: number, to: number): boolean {
  return used.some(span => from < span.to && to > span.from)
}

interface InlineMatch {
  readonly start: number
  readonly end: number
  readonly open: number
  readonly close: number
  readonly className: string
}

/** 行内语法：图片、链接、行内代码、粗体、删除线、斜体。 */
function inlineMatches(text: string): InlineMatch[] {
  const matches: InlineMatch[] = []
  const emit = (start: number, end: number, open: number, close: number, className: string): void => {
    if (overlaps(matches.map(m => ({ from: m.start, to: m.end })), start, end)) return
    matches.push({ start, end, open, close, className })
  }
  const image = /!\[([^\]]*)\]\([^)\s]+\)/g
  for (let match = image.exec(text); match !== null; match = image.exec(text)) {
    emit(match.index, match.index + match[0].length, 0, match[0].length, 'cm-lp-image')
  }
  const link = /\[([^\]]*)\]\(([^)\s]+)\)/g
  for (let match = link.exec(text); match !== null; match = link.exec(text)) {
    const whole = match[0] ?? ''
    const label = match[1] ?? ''
    const start = match.index
    const end = start + whole.length
    if (overlaps(matches.map(m => ({ from: m.start, to: m.end })), start, end)) continue
    matches.push({
      start,
      end,
      open: 1,
      close: whole.length - 1 - label.length,
      className: 'cm-lp-link',
    })
  }
  const code = /`([^`\n]+)`/g
  for (let match = code.exec(text); match !== null; match = code.exec(text)) {
    emit(match.index, match.index + match[0].length, 1, 1, 'cm-lp-code')
  }
  const strong = /\*\*(?=\S)(.+?)(?<=\S)\*\*/g
  for (let match = strong.exec(text); match !== null; match = strong.exec(text)) {
    emit(match.index, match.index + match[0].length, 2, 2, 'cm-lp-strong')
  }
  const strike = /~~(?=\S)(.+?)(?<=\S)~~/g
  for (let match = strike.exec(text); match !== null; match = strike.exec(text)) {
    emit(match.index, match.index + match[0].length, 2, 2, 'cm-lp-strike')
  }
  const emphasis = /(?<![*\w])\*(?=\S)(.+?)(?<=\S)\*(?![*\w])/g
  for (let match = emphasis.exec(text); match !== null; match = emphasis.exec(text)) {
    emit(match.index, match.index + match[0].length, 1, 1, 'cm-lp-em')
  }
  return matches.sort((left, right) => left.start - right.start)
}

function build(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const active = activeLines(view)
  const doc = view.state.doc
  let inFence = false

  for (let n = 1; n <= doc.lines; n += 1) {
    const line = doc.line(n)
    const text = line.text
    const isActive = active.has(n)

    const fence = /^\s*(```|~~~)/.exec(text)
    if (fence !== null) {
      inFence = !inFence
      if (!isActive && line.from < line.to) builder.add(line.from, line.to, Decoration.mark({ class: 'cm-lp-codeblock' }))
      continue
    }
    if (inFence) {
      if (!isActive && line.from < line.to) builder.add(line.from, line.to, Decoration.mark({ class: 'cm-lp-codeblock' }))
      continue
    }

    let contentStart = 0
    const heading = /^(#{1,6})(\s+)(.*)$/.exec(text)
    if (heading !== null) {
      const level = (heading[1] ?? '').length
      const prefix = level + (heading[2] ?? '').length
      if (isActive) {
        if (line.from < line.to) builder.add(line.from, line.to, Decoration.mark({ class: `cm-lp-h${level}` }))
      } else {
        builder.add(line.from, line.from + prefix, hidden)
        if (line.from + prefix < line.to) {
          builder.add(line.from + prefix, line.to, Decoration.mark({ class: `cm-lp-h${level}` }))
        }
        contentStart = prefix
      }
    } else if (!isActive) {
      const quote = /^(\s*>+\s?)(.*)$/.exec(text)
      if (quote !== null) {
        const prefix = (quote[1] ?? '').length
        builder.add(line.from, line.from + prefix, hidden)
        if (line.from + prefix < line.to) {
          builder.add(line.from + prefix, line.to, Decoration.mark({ class: 'cm-lp-quote' }))
        }
        contentStart = prefix
      } else {
        const list = /^(\s*)([-*+]|\d+[.)])(\s+)(?:(\[[ xX]\])(\s+))?(.*)$/.exec(text)
        if (list !== null) {
          const indent = list[1] ?? ''
          const marker = list[2] ?? ''
          const gap = list[3] ?? ''
          const task = list[4] ?? ''
          const taskGap = list[5] ?? ''
          const markerEnd = indent.length + marker.length + gap.length + task.length + taskGap.length
          const ordered = /^\d/.test(marker)
          const checked = /\[[xX]\]/.test(task)
          const bullet = task.length > 0 ? (checked ? '☑ ' : '☐ ') : ordered ? `${marker} ` : '• '
          builder.add(
            line.from + indent.length,
            line.from + markerEnd,
            Decoration.replace({ widget: new TextWidget(bullet, task.length > 0 ? 'cm-lp-task' : 'cm-lp-bullet') }),
          )
          contentStart = markerEnd
        }
      }
    }

    const content = text.slice(contentStart)
    for (const match of inlineMatches(content)) {
      const start = line.from + contentStart + match.start
      const end = line.from + contentStart + match.end
      if (end > line.to) continue
      if (start + match.open < end - match.close) {
        if (!isActive) builder.add(start, start + match.open, hidden)
        builder.add(start + match.open, end - match.close, Decoration.mark({ class: match.className }))
        if (!isActive) builder.add(end - match.close, end, hidden)
      } else if (!isActive) {
        builder.add(start, end, hidden)
      }
    }
  }
  return builder.finish()
}

/** Obsidian 风格的 Live Preview：非光标行按 Markdown 语法渲染。 */
export function livePreview(): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet

      constructor(view: EditorView) {
        this.decorations = build(view)
      }

      update(update: ViewUpdate): void {
        if (update.docChanged || update.selectionSet || update.viewportChanged) {
          this.decorations = build(update.view)
        }
      }
    },
    { decorations: instance => instance.decorations },
  )
}
