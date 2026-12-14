import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_LIVE_DRAFTS, MarkdownStudioRuntime } from '../src/index.ts'
import { RecoveryStore } from '../src/persistence.ts'
import type { RecoveryDraft } from '../src/contracts.ts'

const draft: RecoveryDraft = {
  version: 1,
  documentId: 'doc-1',
  revision: 4,
  path: '/notes/one.md',
  title: 'one.md',
  content: '# One',
  dirty: true,
  updatedAt: 1234,
}

describe('RecoveryStore', () => {
  let directory: string
  let file: string

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'markdown-studio-'))
    file = join(directory, 'nested', 'recovery.json')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('round-trips a recovery draft through an atomic private file', async () => {
    const store = new RecoveryStore({ file, maxContentBytes: 1024 })

    await store.save(draft)
    const loaded = await store.load()

    expect(loaded).toEqual({ draft })
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(draft)
  })

  it('restores the exact closed article from disk in a new runtime without writing the article path', async () => {
    const articlePath = join(directory, 'not-yet-archived.md')
    const store = new RecoveryStore({ file, maxContentBytes: 1024 })
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })
    const article = await runtime.action({ action: 'open', file_path: articlePath, title: '未归档稿', content: '第一段\n\n第二段。' })
    await runtime.release(article.draftKey!)
    const restarted = await MarkdownStudioRuntime.create({ store: new RecoveryStore({ file, maxContentBytes: 1024 }), maxContentBytes: 1024 })
    expect(restarted.snapshot('new-tab')).toMatchObject({ title: '未归档稿', content: '第一段\n\n第二段。', path: articlePath })
    await expect(readFile(articlePath)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('treats a missing file as an empty start without a diagnostic', async () => {
    const store = new RecoveryStore({ file, maxContentBytes: 1024 })

    await expect(store.load()).resolves.toEqual({})
  })

  it('falls back safely when JSON is malformed or content is oversized', async () => {
    await writeFile(file, '{not json', { encoding: 'utf8', flag: 'w' }).catch(async () => {
      const parent = join(directory, 'nested')
      const { mkdir } = await import('node:fs/promises')
      await mkdir(parent, { recursive: true })
      await writeFile(file, '{not json', 'utf8')
    })
    const malformed = await new RecoveryStore({ file, maxContentBytes: 1024 }).load()
    await writeFile(file, JSON.stringify({ ...draft, content: '墙墙' }), 'utf8')
    const oversized = await new RecoveryStore({ file, maxContentBytes: 4 }).load()

    expect(malformed.draft).toBeUndefined()
    expect(malformed.diagnostic).toContain('无法解析恢复草稿')
    expect(oversized.draft).toBeUndefined()
    expect(oversized.diagnostic).toContain('超过 4 字节')
  })

  it('keeps the last valid file when a later atomic write fails', async () => {
    const working = new RecoveryStore({ file, maxContentBytes: 1024 })
    await working.save(draft)
    const failingWriter = vi.fn().mockRejectedValue(new Error('disk full'))
    const failing = new RecoveryStore({ file, maxContentBytes: 1024, writeAtomic: failingWriter })

    await expect(failing.save({ ...draft, content: 'replacement' })).rejects.toThrow('disk full')

    await expect(working.load()).resolves.toEqual({ draft })
  })

  it('bounds the number of live draft states an arbitrary draft key can create', async () => {
    const store = { load: async () => ({}), save: async () => undefined }
    const runtime = await MarkdownStudioRuntime.create({ store, maxContentBytes: 1024 })

    for (let index = 0; index < MAX_LIVE_DRAFTS; index += 1) runtime.snapshot(`key-${index}`)
    expect(() => runtime.snapshot('one-more')).toThrow('活跃草稿数量已达上限')
  })
})
