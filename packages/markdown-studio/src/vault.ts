import { createHash, randomUUID } from 'node:crypto'
import { open, readFile, readdir, realpath, chmod, mkdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'

export interface VaultEntry { name: string; folder: boolean }

export async function currentVault() {
  const config = JSON.parse(await readFile(join(homedir(), 'Library/Application Support/obsidian/obsidian.json'), 'utf8'))
  const vaults = Object.values(config.vaults ?? {}) as { path: string; open?: boolean; ts?: number }[]
  const selected = vaults.filter(v => typeof v.path === 'string' && isAbsolute(v.path))
    .sort((a, b) => Number(!!b.open) - Number(!!a.open) || (b.ts ?? 0) - (a.ts ?? 0))[0]
  if (!selected) throw new Error('未找到已登记的 Obsidian 仓库。')
  return selected.path
}

async function vaultPath(root: string, path: string) {
  const base = await realpath(root)
  if (!path) return base
  if (path.split('/').some(part => !part || part.startsWith('.') || part.includes('\\') || part.includes('\0'))) throw new Error('目录路径无效。')
  const target = join(base, path)
  if (await realpath(target) !== target) throw new Error('不支持符号链接。')
  return target
}

export async function listNotes(root: string, path: string): Promise<VaultEntry[]> {
  const entries = await readdir(await vaultPath(root, path), { withFileTypes: true })
  return entries.filter(e => !e.name.startsWith('.') && (e.isDirectory() || (e.isFile() && /\.md$/i.test(e.name))))
    .map(e => ({ name: e.name, folder: e.isDirectory() }))
    .sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
}

export async function readNote(root: string, path: string) {
  if (!/\.md$/i.test(path)) throw new Error('请选择 Markdown 笔记。')
  const file = await open(await vaultPath(root, path), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = await file.stat()
    if (!stat.isFile() || stat.size > 5 * 1024 * 1024) throw new Error('仅支持 5 MiB 以内的笔记。')
    const bytes = await file.readFile()
    try {
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    } catch {
      throw new Error('这篇笔记不是有效的 UTF-8 文本。请先在原编辑器中转换编码。')
    }
  } finally { await file.close() }
}

export interface NoteSnapshot { content: string; revision: string; identity: string }

export async function openNote(root: string, path: string): Promise<NoteSnapshot> {
  const target = await vaultPath(root, path)
  const content = await readNote(root, path)
  const identity = digest(target)
  return { content, revision: digest(content), identity }
}

function digest(text: string) { return createHash('sha256').update(text).digest('hex') }

const pending = new Set<string>()

export async function saveNote(root: string, input: { path: string; revision: string; identity: string; content: string },
  backupDir = join(homedir(), '.dsh', 'markdown-studio', 'note-backups')) {
  const target = await vaultPath(root, input.path)
  if (digest(target) !== input.identity) throw new Error('当前仓库已切换，请重新打开笔记。')
  if (Buffer.byteLength(input.content) > 5 * 1024 * 1024) throw new Error('笔记超过 5 MiB。')
  if (pending.has(target)) throw new Error('笔记正在保存，请稍后重试。')
  pending.add(target)
  const temp = join(dirname(target), '.studio-' + randomUUID())
  try {
    const check = async () => {
      const original = await openNote(root, input.path)
      if (original.revision !== input.revision) throw new Error('磁盘上的笔记已更改。请复制你的修改，重新载入后合并。')
      return original
    }
    const original = await check()
    if (original.content === input.content) return original.revision
    await mkdir(backupDir, { recursive: true, mode: 0o700 })
    const backup = join(backupDir, input.identity + '-' + original.revision + '.md')
    try { await writeFile(backup, original.content, { flag: 'wx', mode: 0o600 }) }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || await readFile(backup, 'utf8') !== original.content) throw error
    }
    const mode = (await stat(target)).mode & 0o777
    await writeFile(temp, input.content, { flag: 'wx', mode: 0o600 })
    await chmod(temp, mode)
    await check()
    await rename(temp, target)
    return digest(input.content)
  } finally {
    pending.delete(target)
    await rm(temp, { force: true })
  }
}
