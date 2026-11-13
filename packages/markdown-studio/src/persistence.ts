import { readFile, stat } from 'node:fs/promises'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import type { RecoveryDraft } from './contracts.ts'

type AtomicWriter = typeof writeFileAtomic

export interface RecoveryStoreOptions {
  readonly file: string
  readonly maxContentBytes: number
  readonly writeAtomic?: AtomicWriter
}

export interface RecoveryLoadResult {
  readonly draft?: RecoveryDraft
  readonly diagnostic?: string
}

const RECOVERY_FIELDS = new Set([
  'version', 'documentId', 'revision', 'path', 'title', 'content', 'dirty', 'updatedAt',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseRecovery(value: unknown, maxContentBytes: number): RecoveryLoadResult {
  if (!isRecord(value) || Object.keys(value).some(key => !RECOVERY_FIELDS.has(key))) {
    return { diagnostic: '恢复草稿结构无效，已使用空白草稿。' }
  }
  if (value.version !== 1
    || typeof value.documentId !== 'string' || value.documentId.length === 0
    || !Number.isSafeInteger(value.revision) || (value.revision as number) < 0
    || !(value.path === null || typeof value.path === 'string')
    || typeof value.title !== 'string'
    || typeof value.content !== 'string'
    || typeof value.dirty !== 'boolean'
    || !Number.isSafeInteger(value.updatedAt) || (value.updatedAt as number) < 0) {
    return { diagnostic: '恢复草稿字段无效，已使用空白草稿。' }
  }
  const contentBytes = Buffer.byteLength(value.content, 'utf8')
  if (contentBytes > maxContentBytes) {
    return { diagnostic: `恢复草稿正文超过 ${maxContentBytes} 字节限制，已使用空白草稿。` }
  }
  return {
    draft: {
      version: 1,
      documentId: value.documentId,
      revision: value.revision as number,
      path: value.path,
      title: value.title,
      content: value.content,
      dirty: value.dirty,
      updatedAt: value.updatedAt as number,
    },
  }
}

export class RecoveryStore {
  private readonly file: string
  private readonly maxContentBytes: number
  private readonly writeAtomic: AtomicWriter

  constructor(options: RecoveryStoreOptions) {
    this.file = options.file
    this.maxContentBytes = options.maxContentBytes
    this.writeAtomic = options.writeAtomic ?? writeFileAtomic
  }

  async load(): Promise<RecoveryLoadResult> {
    try {
      const info = await stat(this.file)
      const maxFileBytes = this.maxContentBytes + 64 * 1024
      if (!info.isFile() || info.size > maxFileBytes) {
        return { diagnostic: `恢复草稿文件超过 ${maxFileBytes} 字节限制，已使用空白草稿。` }
      }
      const text = await readFile(this.file, 'utf8')
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        return { diagnostic: '无法解析恢复草稿，已使用空白草稿。' }
      }
      return parseRecovery(parsed, this.maxContentBytes)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
      const message = error instanceof Error ? error.message : String(error)
      return { diagnostic: `无法读取恢复草稿：${message}` }
    }
  }

  async save(draft: RecoveryDraft): Promise<void> {
    const validated = parseRecovery(draft, this.maxContentBytes)
    if (validated.draft === undefined) throw new Error(validated.diagnostic ?? '恢复草稿无效')
    await this.writeAtomic(this.file, `${JSON.stringify(validated.draft)}\n`, { mode: 0o600, dirMode: 0o700 })
  }
}
