import { useEffect, useRef, useState } from 'react'

interface Folder {
  name: string
  folders: Map<string, Folder>
  files: File[]
}

function folder(name: string): Folder {
  return { name, folders: new Map(), files: [] }
}

export function indexNotes(files: FileList | readonly File[]): Folder {
  const root = folder('')
  for (const file of Array.from(files)) {
    const parts = file.webkitRelativePath.split('/')
    const [rootName, ...relative] = parts
    if (!rootName || relative.length === 0) continue
    root.name = rootName
    if (!/\.md$/i.test(file.name) || relative.some(part => part.startsWith('.'))) continue
    let current = root
    for (const name of relative.slice(0, -1)) {
      let child = current.folders.get(name)
      if (!child) {
        child = folder(name)
        current.folders.set(name, child)
      }
      current = child
    }
    current.files.push(file)
  }
  return root
}

function NotePreview({ file }: { file: File }) {
  const [text, setText] = useState('正在读取…')
  useEffect(() => {
    let active = true
    if (file.size > 5 * 1024 * 1024) {
      setText('这篇笔记超过 5 MiB，无法预览。')
    } else {
      void file.text().then(
        content => { if (active) setText(content || '这是一篇空笔记。') },
        () => { if (active) setText('读取失败，请确认文件已下载到本机，再重新选择文件夹。') },
      )
    }
    return () => { active = false }
  }, [file])
  return <pre className="studioNoteText">{text}</pre>
}

const collator = new Intl.Collator('zh-CN', { numeric: true })

export function ObsidianFolder() {
  const picker = useRef<HTMLInputElement>(null)
  const [trail, setTrail] = useState<Folder[]>([])
  const [note, setNote] = useState<File>()
  const current = trail.at(-1)
  return <section className="markdownStudioRoot studioFolder">
    <header className="markdownStudioToolbar">
      <button type="button" onClick={() => picker.current?.click()}>{current ? '更换文件夹' : '选择 Obsidian 文件夹'}</button>
      <input hidden type="file" multiple ref={picker} {...{ webkitdirectory: '' }} aria-label="选择文件夹" onChange={event => {
        const files = event.currentTarget.files
        if (!files) return
        setTrail([indexNotes(files)])
        setNote(undefined)
        event.currentTarget.value = ''
      }} />
      {(note || trail.length > 1) && <button type="button" onClick={() => {
        if (note) setNote(undefined)
        else setTrail(trail.slice(0, -1))
      }}>{note ? '返回目录' : '上一级'}</button>}
    </header>
    {current && <p className="studioFolderPath">{[...trail.map(item => item.name), note?.name].filter(Boolean).join(' / ')}</p>}
    {note ? <NotePreview key={note.webkitRelativePath} file={note} /> :
      <div className="studioFolderList">
        {!current && <p>选择 Obsidian 仓库或其中一个文件夹，查看 Markdown 笔记。</p>}
        {current && current.folders.size + current.files.length === 0 && <p>这个目录没有可预览的 Markdown 笔记。</p>}
        {Array.from(current?.folders.values() ?? []).sort((a, b) => collator.compare(a.name, b.name)).map(child =>
          <button type="button" key={child.name} onClick={() => setTrail([...trail, child])}><span aria-hidden="true">▸ </span>{child.name}</button>)}
        {current?.files.slice().sort((a, b) => collator.compare(a.name, b.name)).map(file =>
          <button type="button" key={file.name} onClick={() => setNote(file)}>{file.name}</button>)}
      </div>}
  </section>
}
