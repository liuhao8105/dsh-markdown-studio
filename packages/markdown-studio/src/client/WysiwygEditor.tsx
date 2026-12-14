import { useEffect, useRef, useState } from 'react'
import { defaultValueCtx, Editor, rootCtx } from '@milkdown/core'
import { listener, listenerCtx } from '@milkdown/plugin-listener'
import { commonmark, linkSchema } from '@milkdown/preset-commonmark'
import { getMarkdown, replaceAll } from '@milkdown/utils'
import { isSafeMarkdownLink } from './url-safety.ts'

// Commonmark renders links as real anchors. Keep the original destination in
// the document (so saving is lossless), but never put an unsupported URL
// scheme such as javascript: into a rendered href.
const safeLinkSchema = linkSchema.extendSchema(previous => ctx => {
  const schema = previous(ctx)
  const toDOM = schema.toDOM
  if (toDOM === undefined) return schema
  return {
    ...schema,
    toDOM(mark, inline) {
      if (isSafeMarkdownLink(mark.attrs.href)) return toDOM(mark, inline)
      return ['span', { 'data-studio-unsafe-link': 'true', title: mark.attrs.title ?? '不支持的链接协议，已禁用' }]
    },
  }
})

export type CreateWysiwygEditor = (
  root: HTMLElement,
  initialMarkdown: string,
  onMarkdownChange: (markdown: string) => void,
) => Promise<Editor>

async function createDefaultEditor(
  root: HTMLElement,
  initialMarkdown: string,
  onMarkdownChange: (markdown: string) => void,
): Promise<Editor> {
  return Editor.make()
    .use(commonmark)
    .use(safeLinkSchema)
    .use(listener)
    .config(ctx => {
      ctx.set(rootCtx, root)
      ctx.set(defaultValueCtx, initialMarkdown)
      ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => onMarkdownChange(markdown))
    })
    .create()
}

export interface WysiwygEditorProps {
  readonly value: string
  readonly onChange: (markdown: string) => void
  readonly onReady?: (editor: Editor) => void
  readonly createEditor?: CreateWysiwygEditor
}

export function WysiwygEditor({ value, onChange, onReady, createEditor }: WysiwygEditorProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const editorRef = useRef<Editor | null>(null)
  const valueRef = useRef(value)
  const onChangeRef = useRef(onChange)
  const onReadyRef = useRef(onReady)
  const createEditorRef = useRef(createEditor ?? createDefaultEditor)
  const [error, setError] = useState<Error | null>(null)

  onChangeRef.current = onChange
  onReadyRef.current = onReady

  useEffect(() => {
    const root = rootRef.current
    if (root === null) return
    let disposed = false
    let created: Editor | null = null

    void createEditorRef.current(root, valueRef.current, markdown => {
      if (disposed || markdown === valueRef.current) return
      valueRef.current = markdown
      onChangeRef.current(markdown)
    }).then(editor => {
      created = editor
      if (disposed) {
        void editor.destroy()
        return
      }
      editorRef.current = editor
      onReadyRef.current?.(editor)
    }).catch(reason => {
      if (!disposed) setError(reason instanceof Error ? reason : new Error(String(reason)))
    })

    return () => {
      disposed = true
      editorRef.current = null
      if (created !== null) void created.destroy()
    }
  }, [])

  useEffect(() => {
    if (value === valueRef.current) return
    valueRef.current = value
    const editor = editorRef.current
    if (editor === null) return
    editor.action(replaceAll(value))
    valueRef.current = editor.action(getMarkdown())
  }, [value])

  if (error !== null) throw error
  return <div ref={rootRef} className="markdownStudioWysiwyg milkdown" aria-label="Markdown 阅读模式正文" />
}
