import { useTextHistory, UndoIcon } from './use-text-history.tsx'
import { useLayoutEffect, useRef, useState } from 'react'
import { editorViewCtx } from '@milkdown/core'
import { getMarkdown } from '@milkdown/utils'
import type { Editor } from '@milkdown/core'
import { SourceEditor } from './SourceEditor.tsx'
import { WysiwygEditor } from './WysiwygEditor.tsx'
import type { NoteSnapshot } from '../vault.ts'
import type { VaultRemote } from './ObsidianFolder.tsx'

// Preserve pending edits when the user navigates away or closes the tab.
const pending = new Map<string, NoteSnapshot>()
const inFlight = new Set<string>()
const saveReceipts = new EventTarget()

function cacheDraft(key: string, draft: NoteSnapshot | undefined) {
  if (draft) pending.set(key, draft)
  else pending.delete(key)
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
  } catch { /* The live draft remains in memory. */ }
}

function restore(key: string, initial: NoteSnapshot) {
  if (pending.has(key)) return pending.get(key)!
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (saved?.identity === initial.identity && typeof saved.content === 'string' && typeof saved.revision === 'string') return saved as NoteSnapshot
  } catch { /* Session storage may be unavailable. */ }
  return initial
}

export function frontmatterPrefix(markdown: string) {
  if (!/^\uFEFF?---\r?\n/.test(markdown)) return ''
  const start = markdown.indexOf('\n') + 1
  const end = /^(?:---|\.\.\.)(?:\r?\n|$)/m.exec(markdown.slice(start))
  return end ? markdown.slice(0, start + end.index + end[0].length) : ''
}

export function NoteEditor({ remote, path, initial, draftScope }: {
  remote: VaultRemote; path: string; initial: NoteSnapshot; draftScope: string
}) {
  const key = 'markdown-studio:note:' + draftScope + ':' + initial.identity
  const [note, setNote] = useState(() => restore(key, initial))
  const latest = useRef(note)
  const [saved, setSaved] = useState(initial.content)
  const [mode, setMode] = useState<'source' | 'visual'>('source')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const visual = useRef<Editor | null>(null)
  const front = frontmatterPrefix(note.content)
  const visualBaseline = useRef<unknown>(null)
  const dirty = note.content !== saved
  function flushVisual() {
    const editor = visual.current
    if (!editor || editor.action(ctx => ctx.get(editorViewCtx).state.doc) === visualBaseline.current) return
    edit(front + editor.action(getMarkdown()))
  }
  function update(next: NoteSnapshot, clean: boolean) {
    latest.current = next
    setNote(next)
    cacheDraft(key, clean ? undefined : next)
  }

  useLayoutEffect(() => {
    const receive = (event: Event) => {
      const receipt = (event as CustomEvent<{ before: NoteSnapshot; revision: string }>).detail
      if (latest.current.revision !== receipt.before.revision) return
      setSaved(receipt.before.content)
      const next = { ...latest.current, revision: receipt.revision }
      latest.current = next
      setNote(next)
    }
    saveReceipts.addEventListener(key, receive)
    return () => saveReceipts.removeEventListener(key, receive)
  }, [key])

  function edit(text: string) {
    const content = initial.content.includes('\r\n') ? text.replace(/\r?\n/g, '\r\n') : text
    update({ ...latest.current, content }, content === saved && !inFlight.has(key))
  }
  const history = useTextHistory(note.content, edit, initial.identity)

  async function save() {
    if (busy || inFlight.has(key)) return
    if (mode === 'visual') flushVisual()
    const snapshot = latest.current
    if (snapshot.content === saved) return
    inFlight.add(key)
    setBusy(true)
    setError('')
    try {
      const result = await remote.vaultSave({ ...snapshot, path })
      if (!result.ok) throw result.error
      // The editor may have been remounted and edited while this request was in flight.
      const held = pending.get(key)
      if (held?.revision === snapshot.revision) {
        cacheDraft(key, held.content === snapshot.content ? undefined : { ...held, revision: result.value })
      }
      saveReceipts.dispatchEvent(new CustomEvent(key, { detail: { before: snapshot, revision: result.value } }))
    } catch (reason) {
      setError(typeof reason === 'object' && reason && 'message' in reason ? String(reason.message) : String(reason))
    } finally {
      inFlight.delete(key)
      setBusy(false)
    }
  }
  function changeMode() {
    if (mode === 'visual') flushVisual()
    visual.current = null
    setMode(mode === 'source' ? 'visual' : 'source')
  }
  return <section className="markdownStudioRoot" style={{flex: 1}} aria-label="Obsidian 笔记编辑器" onKeyDownCapture={history.keyDown} onBlurCapture={() => { if (mode === 'visual') flushVisual() }}>
    <header className="markdownStudioToolbar">
      <button onClick={changeMode}>{mode === 'source' ? '阅读模式' : '编辑模式'}</button>
      <button type="button" className="markdownStudioMode" aria-label="撤销" data-studio-hint="撤销（⌘Z / Ctrl+Z）" disabled={!history.canUndo} onMouseDown={event => event.preventDefault()} onClick={history.undo}><UndoIcon /></button>
      <button type="button" className="markdownStudioMode" aria-label="重做" data-studio-hint="重做（⌘⇧Z / Ctrl+Shift+Z）" disabled={!history.canRedo} onMouseDown={event => event.preventDefault()} onClick={history.redo}><UndoIcon redo /></button>
      <button onClick={() => void save()} disabled={busy || (!dirty && mode === 'source')}>保存到 Obsidian</button>
      <span role="status">{busy ? '保存中…' : dirty ? '未保存' : '已同步'}</span>
    </header>
    {error && <div role="alert" className="markdownStudioAlert">{error}
      <button onClick={async () => {
        if (!window.confirm('放弃这篇笔记的本地修改，重新读取磁盘版本？')) return
        try {
          const result = await remote.vaultOpen({ path })
          if (!result.ok) throw result.error
          setMode('source')
          visual.current = null
          update(result.value, true)
          setSaved(result.value.content)
          setError('')
        } catch { setError('重新读取失败，本地修改已保留。') }
      }}>重新载入</button></div>}
    <div className="markdownStudioEditor">{mode === 'source'
      ? <SourceEditor value={note.content} onChange={history.change} />
      : <WysiwygEditor value={note.content.slice(front.length)} onChange={body => history.change(front + body)} onReady={editor => { visual.current = editor; visualBaseline.current = editor.action(ctx => ctx.get(editorViewCtx).state.doc) }} />}</div>
  </section>
}
