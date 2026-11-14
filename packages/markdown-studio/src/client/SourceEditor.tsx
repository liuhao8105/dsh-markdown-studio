import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { livePreview } from './live-preview.ts'
import { markdownEditing } from './markdown-editing.ts'

export interface SourceEditorProps {
  readonly value: string
  readonly onChange: (value: string) => void
}

const harnessTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--dsw-alias-bg-layer-1, #fff)',
    color: 'var(--dsw-alias-label-primary, #1b1b1c)',
    fontSize: 'var(--ds-font-size-text, 14px)',
  },
  '.cm-scroller': {
    fontFamily: 'var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)',
    lineHeight: '1.7',
  },
  '.cm-content': { padding: '18px 20px 40px' },
  '.cm-gutters': {
    backgroundColor: 'var(--dsw-alias-bg-layer-1, #fff)',
    backgroundClip: 'content-box',
    padding: '0 1px 0 3px',
    color: 'var(--dsw-alias-label-tertiary, #8a8d91)',
    border: 'none',
    boxShadow: 'none',
  },

  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: 'var(--dsw-alias-label-primary, #1b1b1c)' },
  '.cm-lp-h1': { fontSize: '1.7em', fontWeight: '650', lineHeight: '1.35' },
  '.cm-lp-h2': { fontSize: '1.45em', fontWeight: '650', lineHeight: '1.35' },
  '.cm-lp-h3': { fontSize: '1.25em', fontWeight: '650', lineHeight: '1.35' },
  '.cm-lp-h4': { fontSize: '1.1em', fontWeight: '650' },
  '.cm-lp-h5': { fontSize: '1em', fontWeight: '650' },
  '.cm-lp-h6': { fontSize: '.95em', fontWeight: '650' },
  '.cm-lp-strong': { fontWeight: '650' },
  '.cm-lp-em': { fontStyle: 'italic' },
  '.cm-lp-strike': { textDecoration: 'line-through' },
  '.cm-lp-code': {
    fontFamily: 'var(--ds-font-family-code, ui-monospace, monospace)',
    backgroundColor: 'rgba(255,255,255,.08)',
    borderRadius: '3px',
    padding: '0 2px',
  },
  '.cm-lp-link': { color: '#7cb3ff', textDecoration: 'none' },
  '.cm-link': { textDecoration: 'none' },
  '.cm-lp-h1 span, .cm-lp-h2 span, .cm-lp-h3 span, .cm-lp-h4 span, .cm-lp-h5 span, .cm-lp-h6 span': { textDecoration: 'none' },
  '.cm-lp-link span': { textDecoration: 'none' },
  '.cm-lp-image': { color: '#7cb3ff' },
  '.cm-lp-bullet': { color: 'var(--dsw-alias-label-tertiary, #8a8d91)' },
  '.cm-lp-quote': {
    borderLeft: '3px solid rgba(255,255,255,.18)',
    paddingLeft: '10px',
    color: 'var(--dsw-alias-label-secondary, #a3a7ad)',
  },
  '.cm-lp-codeblock': {
    fontFamily: 'var(--ds-font-family-code, ui-monospace, monospace)',
    backgroundColor: 'rgba(255,255,255,.05)',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, &:not(.cm-focused) .cm-selectionBackground': {
    backgroundColor: 'var(--dsw-alias-bg-document-selection, rgba(59,130,246,.4))',
  },
  '.cm-activeLine': { backgroundColor: 'transparent' },
  '.cm-content ::selection': {
    backgroundColor: 'transparent !important',
    color: 'inherit !important',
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
          markdownEditing,
          basicSetup,
          markdown(),
          livePreview(),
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
