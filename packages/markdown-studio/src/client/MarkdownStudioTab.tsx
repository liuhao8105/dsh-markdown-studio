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
          <button className="markdownStudioMode" type="button" role="tab" aria-selected={mode === 'source'} onClick={() => setMode('source')}>源码</button>
          <button className="markdownStudioMode" type="button" role="tab" aria-selected={mode === 'wysiwyg'} onClick={() => setMode('wysiwyg')}>所见即所得</button>
        </div>
        <span className="markdownStudioStatus">CommonMark</span>
      </header>
      <div className="markdownStudioMeta">
        <span className="markdownStudioPath" title={draft.path ?? '尚未指定路径'}>{draft.path ?? '尚未指定路径'}</span>
        <span className={draft.dirty ? 'markdownStudioDirty' : 'markdownStudioSaved'}>{draft.dirty ? '未保存' : '已同步'}</span>
      </div>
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
