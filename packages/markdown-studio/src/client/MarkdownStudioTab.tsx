import { useTextHistory, UndoIcon } from './use-text-history.tsx'
import { StudioNavigationButton } from './StudioNavigationButton.tsx'
import { SidebarHomeButton } from './SidebarHomeButton.tsx'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { StudioController } from './controller.ts'
import { SourceEditor } from './SourceEditor.tsx'
import { WysiwygEditor } from './WysiwygEditor.tsx'

export interface MarkdownStudioTabProps {
  readonly openVault?: () => void
  readonly openHome: () => void
  readonly controller: StudioController
}

type Mode = 'source' | 'wysiwyg'

function editableTitle(title: string): string {
  return title === '未命名' ? '' : title.replace(/\.md$/i, '')
}

export function MarkdownStudioTab({ controller, openHome, openVault }: MarkdownStudioTabProps) {
  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const draft = view.draft
  const [recovering, setRecovering] = useState(false)
  const [recoveryMessage, setRecoveryMessage] = useState('')
  const [recoveryError, setRecoveryError] = useState('')
  const recoveryBusy = useRef(false)
  const [mode, setMode] = useState<Mode>('source')
  const [title, setTitle] = useState(editableTitle(draft?.title ?? '未命名'))
  const [content, setContent] = useState(draft?.content ?? '')
  const commitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<{ title: string; content: string } | null>(null)
  const titleRef = useRef(title)
  const contentRef = useRef(content)

  useEffect(() => {
    if (draft === null) return
    if (pending.current !== null) return
    const nextTitle = editableTitle(draft.title)
    titleRef.current = nextTitle
    contentRef.current = draft.content
    setTitle(nextTitle)
    setContent(draft.content)
  }, [draft?.documentId, draft?.revision])

  const flushPending = (): void => {
    if (commitTimer.current !== undefined) clearTimeout(commitTimer.current)
    commitTimer.current = undefined
    const mutation = pending.current
    pending.current = null
    if (mutation !== null) void controller.edit(mutation).catch(() => undefined)
  }

  useEffect(() => {
    const unregister = controller.registerBeforeClose(flushPending)
    window.addEventListener('pagehide', flushPending)
    return () => {
      unregister()
      window.removeEventListener('pagehide', flushPending)
      flushPending()
    }
  }, [controller])

  const schedule = (next: { title: string; content: string }): void => {
    pending.current = next
    if (commitTimer.current !== undefined) clearTimeout(commitTimer.current)
    commitTimer.current = setTimeout(() => {
      flushPending()
    }, 250)
  }

  const changeTitle = (next: string): void => {
    titleRef.current = next
    setTitle(next)
    schedule({ title: next, content: contentRef.current })
  }

  const changeContent = (next: string): void => {
    contentRef.current = next
    setContent(next)
    schedule({ title: titleRef.current, content: next })
  }

  const history = useTextHistory(content, changeContent, draft?.documentId)

  const recoverDraft = async (): Promise<void> => {
    if (recoveryBusy.current) return
    recoveryBusy.current = true
    setRecovering(true)
    setRecoveryMessage('')
    setRecoveryError('')
    try {
      const restored = await controller.recoverDraft()
      setRecoveryMessage(restored ? '已请求在新标签中打开恢复草稿，当前内容已保留。' : '暂无可恢复的草稿。')
    } catch (error) {
      setRecoveryError(error instanceof Error ? error.message : String(error))
    } finally {
      recoveryBusy.current = false
      setRecovering(false)
    }
  }

  if (draft === null) return <div className="markdownStudioLoading">正在载入写作器…</div>

  return (
    <section
      className="markdownStudioRoot"
      aria-label="Markdown 写作器"
      onKeyDownCapture={history.keyDown}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) flushPending()
      }}
    >
      <header className="markdownStudioToolbar">
        <SidebarHomeButton onClick={() => { flushPending(); openHome() }} />
        {openVault && <StudioNavigationButton target="vault" onClick={() => { flushPending(); openVault() }} />}
        <div className="markdownStudioTabs" role="tablist" aria-label="视图模式">
          <button
            className="markdownStudioMode"
            type="button"
            role="tab"
            aria-selected={mode === 'source'}
            aria-label="编辑模式"
            data-studio-hint="编辑模式"
            onClick={() => setMode('source')}
          >
            <PenLineIcon />
          </button>
          <button
            className="markdownStudioMode"
            type="button"
            role="tab"
            aria-selected={mode === 'wysiwyg'}
            aria-label="阅读模式"
            data-studio-hint="阅读模式"
            onClick={() => setMode('wysiwyg')}
          >
            <BookOpenIcon />
          </button>
        </div>
        <button type="button" className="markdownStudioMode markdownStudioRecover" aria-label="撤销" data-studio-hint="撤销（⌘Z / Ctrl+Z）" disabled={!history.canUndo} onMouseDown={event => event.preventDefault()} onClick={history.undo}><UndoIcon /></button>
        <button type="button" className="markdownStudioMode markdownStudioRecover" aria-label="重做" data-studio-hint="重做（⌘⇧Z / Ctrl+Shift+Z）" disabled={!history.canRedo} onMouseDown={event => event.preventDefault()} onClick={history.redo}><UndoIcon redo /></button>
        <button
          type="button"
          className="markdownStudioMode markdownStudioRecover"
          aria-label="恢复上次保存"
          data-studio-hint="恢复上次保存"
          disabled={recovering}
          aria-busy={recovering}
          onClick={() => { void recoverDraft() }}
        ><RestoreIcon /></button>
        <span className="markdownStudioStatus">Writing</span>
      </header>
      {recoveryMessage && <div className="markdownStudioRecoveryNotice" role="status">{recoveryMessage}</div>}
      {recoveryError && <div className="markdownStudioAlert" role="alert">{recoveryError}</div>}
      {view.error !== null && <div className="markdownStudioAlert" role="alert">{view.error}</div>}
      {draft.diagnostic !== undefined && <div className="markdownStudioAlert" role="alert">{draft.diagnostic}</div>}
      <input
        className="markdownStudioDocumentTitle"
        type="text"
        aria-label="标题"
        placeholder="标题"
        maxLength={512}
        value={title}
        onChange={event => changeTitle(event.currentTarget.value)}
      />
      <div className="markdownStudioEditor" role="tabpanel">
        {mode === 'source'
          ? <SourceEditor value={content} onChange={history.change} />
          : <WysiwygEditor value={content} onChange={history.change} />}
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

function RestoreIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 11a9 9 0 1 1 2.7 7.4" />
      <path d="M3 4v7h7" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}
