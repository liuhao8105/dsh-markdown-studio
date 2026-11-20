import { useEffect, useState } from 'react'
import type { VaultEntry } from '../vault.ts'

type Reply<T> = { ok: true; value: T } | { ok: false; error: unknown }
export interface VaultRemote {
  vaultList(input: { path: string }): Promise<Reply<VaultEntry[]>>
  vaultRead(input: { path: string }): Promise<Reply<string>>
}

function useLoad<T>(fetch: () => Promise<Reply<T>>, deps: readonly unknown[]) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void fetch().then(response => {
      if (!response.ok) throw response.error
      if (active) setData(response.value)
    }).catch(reason => {
      if (active) setError(reason?.message || '读取失败，请检查本机 Obsidian 仓库。')
    })
    return () => { active = false }
  }, deps)
  return { data, error }
}

interface TreeProps { remote: VaultRemote; path: string; select: (path: string) => void }

function FolderBranch({ remote, path, select }: TreeProps) {
  const { data, error } = useLoad(() => remote.vaultList({ path }), [remote, path])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  if (error) return <p role="alert">{error}</p>
  if (!data) return <p>正在读取目录…</p>
  if (!data.length) return <small>此目录没有笔记</small>
  return <ul>{data.map(entry => {
    const child = path ? path + '/' + entry.name : entry.name
    const open = expanded.has(child)
    return <li key={child}>{entry.folder ? <>
      <button aria-expanded={open} onClick={() => setExpanded(previous => {
        const next = new Set(previous)
        if (next.has(child)) next.delete(child)
        else next.add(child)
        return next
      })}><span aria-hidden="true">{open ? '▾ ' : '▸ '}</span>{entry.name}</button>
      {open && <FolderBranch remote={remote} path={child} select={select} />}
    </> : <button onClick={() => select(child)}>{entry.name}</button>}</li>
  })}</ul>
}

function Preview({ remote, path }: Pick<TreeProps, 'remote' | 'path'>) {
  const { data, error } = useLoad(() => remote.vaultRead({ path }), [remote, path])
  return <pre className="studioNoteText">{error || (data === undefined ? '正在读取…' : data || '这是一篇空笔记。')}</pre>
}

export function ObsidianFolder({ remote }: { remote: VaultRemote }) {
  const [note, select] = useState('')
  return <section className="markdownStudioRoot studioFolder">
    <nav aria-label="Obsidian 目录树" className="studioFolderList" style={{ flex: note ? '1 1 40%' : '1' }}>
      <FolderBranch remote={remote} path="" select={select} />
    </nav>
    {note && <><header className="markdownStudioToolbar"><strong className="studioFolderPath">{note}</strong>
      <button onClick={() => select('')}>关闭预览</button></header>
      <Preview key={note} path={note} remote={remote} /></>}
  </section>
}
