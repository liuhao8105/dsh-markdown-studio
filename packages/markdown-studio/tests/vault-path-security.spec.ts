import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { listNotes, openNote } from '../src/vault.ts'

it('rejects traversal, absolute, hidden and malformed vault paths', async () => {
  const root = await mkdtemp(join(tmpdir(), 'studio-path-'))
  try {
    await mkdir(join(root, 'sub'))
    await writeFile(join(root, 'sub', 'note.md'), '# note\n')
    const invalid = [
      '../outside.md',
      'sub/../../outside.md',
      '/etc/passwd',
      '.hidden/note.md',
      'sub/.hidden/note.md',
      'sub//note.md',
      'sub\\note.md',
      'sub/note.md\u0000',
    ]
    for (const path of invalid) {
      await expect(listNotes(root, path), path).rejects.toThrow()
      await expect(openNote(root, path), path).rejects.toThrow()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
