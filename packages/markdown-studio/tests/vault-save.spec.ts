import { mkdtemp, writeFile, readFile, mkdir, rm, readdir, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { openNote, saveNote } from '../src/vault.ts'

it('writes the selected note, backs up the original and rejects stale, linked and wrong-vault writes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'studio-note-'))
  try {
    const path = '日记.md'
    const target = join(root, path)
    const backups = join(root, 'backups')
    const content = '\uFEFF---\r\ntags: [文稿]\r\n---\r\n正文\r\n'
    await writeFile(target, content)
    const before = await openNote(root, path)
    const input = { ...before, path, content: content + '新段落\r\n' }
    const revision = await saveNote(root, input, backups)
    expect(await readFile(target, 'utf8')).toBe(input.content)
    expect(await readFile(join(backups, (await readdir(backups))[0]!), 'utf8')).toBe(content)
    await writeFile(target, '来自 Obsidian 的修改')
    await expect(saveNote(root, { ...input, revision }, backups)).rejects.toThrow('已更改')
    expect(await readFile(target, 'utf8')).toBe('来自 Obsidian 的修改')
    const other = join(root, 'other')
    await mkdir(other)
    await writeFile(join(other, path), content)
    await expect(saveNote(other, input, backups)).rejects.toThrow('仓库已切换')
    const legacy = Buffer.from([0xc4, 0xe3, 0xba, 0xc3])
    await writeFile(target, legacy)
    await expect(openNote(root, path)).rejects.toThrow('UTF-8')
    await expect(saveNote(root, input, backups)).rejects.toThrow('UTF-8')
    expect(await readFile(target)).toEqual(legacy)
    await symlink(target, join(root, 'alias.md'))
    await expect(saveNote(root, { ...input, path: 'alias.md' }, backups)).rejects.toThrow('符号链接')
  } finally { await rm(root, { recursive: true, force: true }) }
})
