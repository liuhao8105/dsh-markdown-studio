import { open, readFile, readdir, realpath } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'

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
    return await file.readFile('utf8')
  } finally { await file.close() }
}
