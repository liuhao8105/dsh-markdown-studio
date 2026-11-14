import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { StudioController } from './controller.ts'
import { SourceEditor } from './SourceEditor.tsx'
import { WysiwygEditor } from './WysiwygEditor.tsx'

export interface MarkdownStudioTabProps {
  readonly controller: StudioController
}

type Mode = 'source' | 'wysiwyg'

export function MarkdownStudioTab({ controller }: MarkdownStudioTabProps) {
  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const draft = view.draft
  const [mode, setMode] = useState<Mode>('source')
  const [content, setContent] = useState(draft?.content ?? '')
  const commitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (draft !== null) setContent(draft.content)
  }, [draft?.documentId, draft?.revision])

  useEffect(() => () => {
    if (commitTimer.current !== undefined) clearTimeout(commitTimer.current)
  }, [])

  const change = (next: string): void => {
    setContent(next)
    if (commitTimer.current !== undefined) clearTimeout(commitTimer.current)
    commitTimer.current = setTimeout(() => {
      commitTimer.current = undefined
      void controller.edit(next).catch(() => undefined)
    }, 250)
  }

  if (draft === null) return <div className="markdownStudioLoading">正在载入写作器…</div>

  return (
    <section className="markdownStudioRoot" aria-label="Markdown 写作器">
      <header className="markdownStudioToolbar">
        <div className="markdownStudioTabs" role="tablist" aria-label="编辑模式">
          <button
            className="markdownStudioMode"
            type="button"
            role="tab"
            aria-selected={mode === 'source'}
            aria-label="源码"
            title="源码模式"
            onClick={() => setMode('source')}
          >
            <PenLineIcon />
          </button>
          <button
            className="markdownStudioMode"
            type="button"
            role="tab"
            aria-selected={mode === 'wysiwyg'}
            aria-label="所见即所得"
            title="所见即所得"
            onClick={() => setMode('wysiwyg')}
          >
            <BookOpenIcon />
          </button>
        </div>
        <span className="markdownStudioStatus">Writing</span>
      </header>
      {view.error !== null && <div className="markdownStudioAlert" role="alert">{view.error}</div>}
      {draft.diagnostic !== undefined && <div className="markdownStudioAlert" role="alert">{draft.diagnostic}</div>}
      <div className="markdownStudioEditor" role="tabpanel">
        {mode === 'source'
          ? <SourceEditor value={content} onChange={change} />
          : <WysiwygEditor value={content} onChange={change} />}
      </div>
    </section>
  )
}

function PenLineIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function BookOpenIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2Z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z" />
    </svg>
  )
}
