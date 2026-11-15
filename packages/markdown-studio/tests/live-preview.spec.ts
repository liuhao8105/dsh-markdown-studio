// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { basicSetup } from 'codemirror'
import { livePreview } from '../src/client/live-preview.ts'

function mount(doc: string, anchor: number): EditorView {
  const parent = document.createElement('div')
  document.body.appendChild(parent)
  return new EditorView({
    parent,
    state: EditorState.create({
      doc,
      selection: { anchor },
      extensions: [basicSetup, livePreview()],
    }),
  })
}

describe('live preview', () => {
  it('renders headings on non-cursor lines', () => {
    const view = mount('# 标题\n\n正文', 0)
    try {
      const lines = view.contentDOM.querySelectorAll('.cm-line')
      expect(lines[0]?.textContent).toBe('# 标题')
      expect(lines[2]?.textContent).toBe('正文')
    } finally {
      view.destroy()
    }
  })

  it('hides heading markers away from the cursor and applies heading style', () => {
    const view = mount('# 标题\n\n正文', 6)
    try {
      const heading = view.contentDOM.querySelector('.cm-lp-h1')
      expect(heading).not.toBeNull()
      expect(view.contentDOM.textContent).not.toContain('# 标题')
      expect(view.contentDOM.textContent).toContain('标题')
    } finally {
      view.destroy()
    }
  })

  it('hides bold markers but keeps styled text', () => {
    const view = mount('# 标题\n\n正文 **粗体**', 3)
    try {
      expect(view.contentDOM.querySelector('.cm-lp-strong')?.textContent).toBe('粗体')
      expect(view.contentDOM.textContent).toContain('正文 粗体')
      expect(view.contentDOM.textContent).not.toContain('**粗体**')
    } finally {
      view.destroy()
    }
  })

  it('keeps syntax on the cursor line but still applies heading style', () => {
    const view = mount('# 标题\n\n正文', 0)
    try {
      expect(view.contentDOM.textContent).toContain('# 标题')
      expect(view.contentDOM.querySelector('.cm-lp-h1')).not.toBeNull()
    } finally {
      view.destroy()
    }
  })

  it('reveals source on the cursor line', () => {
    const view = mount('第一行\n\n正文 **粗体**', 10)
    try {
      expect(view.contentDOM.textContent).toContain('**粗体**')
    } finally {
      view.destroy()
    }
  })

  it('replaces list markers with bullets', () => {
    const view = mount('# 标题\n\n- 一项\n- 二项', 0)
    try {
      expect(view.contentDOM.querySelectorAll('.cm-lp-bullet').length).toBe(2)
      expect(view.contentDOM.textContent).not.toContain('- 一项')
    } finally {
      view.destroy()
    }
  })

  it('renders inline code and links', () => {
    const view = mount('# 标题\n\n`code` 和 [链接](https://example.com)', 0)
    try {
      expect(view.contentDOM.querySelector('.cm-lp-code')?.textContent).toBe('code')
      expect(view.contentDOM.querySelector('.cm-lp-link')?.textContent).toBe('链接')
      expect(view.contentDOM.textContent).not.toContain('https://example.com')
    } finally {
      view.destroy()
    }
  })
})
