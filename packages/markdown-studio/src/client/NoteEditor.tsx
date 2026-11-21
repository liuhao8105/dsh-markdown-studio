import { useRef, useState } from 'react'
import { editorViewCtx } from '@milkdown/core'
import { getMarkdown } from '@milkdown/utils'
import type { Editor } from '@milkdown/core'
import { SourceEditor } from './SourceEditor.tsx'
import { WysiwygEditor } from './WysiwygEditor.tsx'
import type { NoteSnapshot } from '../vault.ts'
import type { VaultRemote } from './ObsidianFolder.tsx'

// Preserve pending edits when the user navigates away or closes the tab.
const pending = new Map<string, NoteSnapshot>()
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
    if (clean) pending.delete(key)
    else pending.set(key, next)
    try {
      if (clean) sessionStorage.removeItem(key)
      else sessionStorage.setItem(key, JSON.stringify(next))
    } catch { /* The live draft remains in memory. */ }
  }
  function edit(text: string) {
    const content = initial.content.includes('\r\n') ? text.replace(/\r?\n/g, '\r\n') : text
    update({ ...latest.current, content }, content === saved)
  }
  async function save() {
    if (busy) return
    if (mode === 'visual') flushVisual()
    const snapshot = latest.current
    if (snapshot.content === saved) return
    setBusy(true)
    setError('')
    try {
      const result = await remote.vaultSave({ ...snapshot, path })
      if (!result.ok) throw result.error
      setSaved(snapshot.content)
      update({ ...latest.current, revision: result.value }, latest.current.content === snapshot.content)
    } catch (reason) {
      setError(typeof reason === 'object' && reason && 'message' in reason ? String(reason.message) : String(reason))
    } finally { setBusy(false) }
  }
  function changeMode() {
    if (mode === 'visual') flushVisual()
    visual.current = null
    setMode(mode === 'source' ? 'visual' : 'source')
  }
  return <section className="markdownStudioRoot" style={{flex: 1}} aria-label="Obsidian 笔记编辑器" onBlurCapture={() => { if (mode === 'visual') flushVisual() }}>
    <header className="markdownStudioToolbar">
      <button onClick={changeMode}>{mode === 'source' ? '阅读模式' : '编辑模式'}</button>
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
      ? <SourceEditor value={note.content} onChange={edit} />
      : <WysiwygEditor value={note.content.slice(front.length)} onChange={body => edit(front + body)} onReady={editor => { visual.current = editor; visualBaseline.current = editor.action(ctx => ctx.get(editorViewCtx).state.doc) }} />}</div>
  </section>
}
