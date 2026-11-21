import { usePublishVaultTitle } from './vault-title.ts'
import { StudioNavigationButton } from './StudioNavigationButton.tsx'
import { SidebarHomeButton } from './SidebarHomeButton.tsx'
import { useEffect, useState } from 'react'
import { NoteEditor } from './NoteEditor.tsx'
import type { NoteSnapshot, VaultEntry } from '../vault.ts'

type Reply<T> = { ok: true; value: T } | { ok: false; error: unknown }
export interface VaultRemote {
  vaultList(input: { path: string }): Promise<Reply<VaultEntry[]>>
  vaultOpen(input: { path: string }): Promise<Reply<NoteSnapshot>>
  vaultSave(input: NoteSnapshot & { path: string }): Promise<Reply<string>>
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

interface TreeProps { remote: VaultRemote; path: string; select: (path: string, folder: boolean) => void }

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
      <div className="studioFolderRow"><button aria-label={(open ? '收起 ' : '展开 ') + entry.name} aria-expanded={open} onClick={() => setExpanded(previous => {
        const next = new Set(previous)
        if (next.has(child)) next.delete(child)
        else next.add(child)
        return next
      })}><span aria-hidden="true">{open ? '▾ ' : '▸ '}</span></button><button onClick={() => select(child, true)}>{entry.name}</button></div>
      {open && <FolderBranch remote={remote} path={child} select={select} />}
    </> : <button onClick={() => select(child, false)}>{entry.name}</button>}</li>
  })}</ul>
}

function Preview({ remote, path, draftScope }: Pick<TreeProps, 'remote' | 'path'> & { draftScope: string }) {
  const { data, error } = useLoad(() => remote.vaultOpen({ path }), [remote, path])
  if (!data) return <p role="status">{error || '正在读取…'}</p>
  return <NoteEditor draftScope={draftScope} initial={data} path={path} remote={remote} />

}

interface Location { path: string; folder: boolean }

export function ObsidianFolder({ remote, openHome, returnToDraft, draftScope, tabId }: { tabId: string; draftScope: string; remote: VaultRemote; openHome: () => void; returnToDraft: (() => void) | undefined }) {
  const [location, setLocation] = useState<Location>({ path: '', folder: true })
  const [forward, setForward] = useState<Location[]>([])
  const { path, folder } = location
  usePublishVaultTitle(tabId, path, folder)
  const address = path ? 'Obsidian / ' + path.split('/').join(' / ') : 'Obsidian /'

  function enter(nextPath: string, directory: boolean) {
    setForward([])
    setLocation({ path: nextPath, folder: directory })
  }

  function up() {
    if (!path) return
    setForward([location, ...forward])
    setLocation({ path: path.split('/').slice(0, -1).join('/'), folder: true })
  }

  function down() {
    const [next, ...remaining] = forward
    if (!next) return
    setLocation(next)
    setForward(remaining)
  }

  return <section className="markdownStudioRoot studioFolder">
    <header className="markdownStudioToolbar studioFolderNav">
      <SidebarHomeButton onClick={openHome} />
      <button type="button" onClick={up} disabled={!path} aria-label="返回上一级" title="返回上一级">←</button>
      <button type="button" onClick={down} disabled={!forward.length} aria-label="前进至下一级" title="前进至下一级">→</button>
      {returnToDraft && <StudioNavigationButton target="draft" onClick={returnToDraft} />}
      <span className="studioFolderPath" aria-label="当前位置" data-path={address} tabIndex={0}>
        <span className="studioFolderPathText">{address}</span>
      </span>
    </header>
    {folder ? <nav aria-label="Obsidian 目录树" className="studioFolderList">
      <FolderBranch key={path} remote={remote} path={path} select={enter} />
    </nav> : <Preview draftScope={draftScope} key={path} path={path} remote={remote} />}
  </section>
}
