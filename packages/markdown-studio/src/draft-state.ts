import { basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { DraftMutation, DraftSnapshot, RecoveryDraft, UpdateDraftInput } from './contracts.ts'

export interface DraftStateOptions {
  readonly maxContentBytes: number
  readonly createId?: () => string
  readonly now?: () => number
  readonly recovered?: RecoveryDraft
}

function titleOf(path: string | null): string {
  return path === null ? '未命名' : basename(path) || '未命名'
}

function requestedTitle(value: string | undefined): string | undefined {
  const title = value?.trim()
  return title === undefined || title.length === 0 ? undefined : title
}

export class DraftState {
  private readonly maxContentBytes: number
  private readonly createId: () => string
  private readonly now: () => number
  private current: DraftSnapshot

  constructor(options: DraftStateOptions) {
    this.maxContentBytes = options.maxContentBytes
    this.createId = options.createId ?? randomUUID
    this.now = options.now ?? Date.now
    const recovered = options.recovered
    this.current = recovered === undefined
      ? {
          documentId: this.createId(),
          revision: 0,
          stateVersion: 0,
          openRequestId: 0,
          path: null,
          title: '未命名',
          content: '',
          dirty: false,
          updatedAt: this.now(),
        }
      : {
          documentId: recovered.documentId,
          revision: recovered.revision,
          stateVersion: 0,
          openRequestId: 0,
          path: recovered.path,
          title: recovered.title,
          content: recovered.content,
          dirty: recovered.dirty,
          updatedAt: recovered.updatedAt,
        }
  }

  snapshot(): DraftSnapshot {
    return { ...this.current }
  }

  recovery(): RecoveryDraft {
    const { documentId, revision, path, title, content, dirty, updatedAt } = this.current
    return { version: 1, documentId, revision, path, title, content, dirty, updatedAt }
  }

  show(): DraftSnapshot {
    this.current = {
      ...this.current,
      stateVersion: this.current.stateVersion + 1,
      openRequestId: this.current.openRequestId + 1,
      updatedAt: this.now(),
    }
    return this.snapshot()
  }

  newDocument(input: { readonly content: string; readonly title?: string }): DraftMutation {
    return this.replaceDocument(null, input.content, true, input.title)
  }

  openDocument(input: { readonly path: string; readonly content: string; readonly title?: string }): DraftMutation {
    return this.replaceDocument(input.path, input.content, false, input.title)
  }

  update(input: UpdateDraftInput): DraftMutation {
    if (input.documentId !== this.current.documentId) return this.refused('stale-document')
    if (input.expectedRevision !== this.current.revision) return this.refused('stale-revision')
    if (!this.fits(input.content)) return this.refused('too-large')
    const title = requestedTitle(input.title) ?? '未命名'
    if (input.content === this.current.content && title === this.current.title) return { ok: true, snapshot: this.snapshot() }
    this.current = {
      ...this.current,
      title,
      content: input.content,
      revision: this.current.revision + 1,
      stateVersion: this.current.stateVersion + 1,
      dirty: true,
      updatedAt: this.now(),
    }
    return { ok: true, snapshot: this.snapshot() }
  }

  markSaved(input: { readonly expectedRevision: number; readonly path: string; readonly documentId?: string; readonly content?: string }): DraftMutation {
    if (input.documentId !== undefined && input.documentId !== this.current.documentId) return this.refused('stale-document')
    if (input.expectedRevision !== this.current.revision) return this.refused('stale-revision')
    const content = input.content ?? this.current.content
    if (!this.fits(content)) return this.refused('too-large')
    this.current = {
      ...this.current,
      content,
      revision: this.current.revision + Number(content !== this.current.content),
      path: input.path,
      title: this.current.title === '未命名' ? titleOf(input.path) : this.current.title,
      dirty: false,
      stateVersion: this.current.stateVersion + 1,
      updatedAt: this.now(),
    }
    return { ok: true, snapshot: this.snapshot() }
  }

  private replaceDocument(path: string | null, content: string, dirty: boolean, title?: string): DraftMutation {
    if (!this.fits(content)) return this.refused('too-large')
    this.current = {
      documentId: this.createId(),
      revision: this.current.revision + 1,
      stateVersion: this.current.stateVersion + 1,
      openRequestId: this.current.openRequestId + 1,
      path,
      title: requestedTitle(title) ?? titleOf(path),
      content,
      dirty,
      updatedAt: this.now(),
    }
    return { ok: true, snapshot: this.snapshot() }
  }

  private fits(content: string): boolean {
    return Buffer.byteLength(content, 'utf8') <= this.maxContentBytes
  }

  private refused(reason: 'stale-document' | 'stale-revision' | 'too-large'): DraftMutation {
    return { ok: false, reason, snapshot: this.snapshot() }
  }
}
