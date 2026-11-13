import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

export interface SourceEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
}

const harnessTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--dsw-alias-bg-base, #fff)',
    color: 'var(--dsw-alias-label-primary, #1b1b1c)',
    fontSize: 'var(--ds-font-size-text, 14px)',
  },
  '.cm-scroller': {
    fontFamily: 'var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)',
    lineHeight: '1.7',
  },
  '.cm-content': { padding: '18px 20px 40px' },
  '.cm-gutters': {
    backgroundColor: 'var(--dsw-alias-bg-base, #fff)',
    color: 'var(--dsw-alias-label-tertiary, #7f8287)',
    borderRight: '1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.1))',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: 'var(--dsw-alias-label-primary, #1b1b1c)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'var(--dsw-alias-bg-document-selection, rgba(65,118,230,.25))',
  },
})

export function SourceEditor({ value, onChange }: SourceEditorProps) {
  const root = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const syncing = useRef(false)
  onChangeRef.current = onChange

  useEffect(() => {
    if (root.current === null) return
    const view = new EditorView({
      parent: root.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          markdown(),
          EditorView.lineWrapping,
          harnessTheme,
          EditorView.updateListener.of(update => {
            if (update.docChanged && !syncing.current) onChangeRef.current(update.state.doc.toString())
          }),
        ],
      }),
    })
    editor.current = view
    return () => {
      editor.current = null
      view.destroy()
    }
  }, [])

  useEffect(() => {
    const view = editor.current
    if (view === null || view.state.doc.toString() === value) return
    syncing.current = true
    try {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    } finally {
      syncing.current = false
    }
  }, [value])

  return <div className="markdownStudioSource" ref={root} aria-label="Markdown 源码编辑器" />
}
