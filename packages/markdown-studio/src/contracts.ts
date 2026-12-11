export interface DraftSnapshot {
  readonly documentId: string
  readonly revision: number
  readonly stateVersion: number
  readonly openRequestId: number
  readonly path: string | null
  readonly title: string
  readonly content: string
  readonly dirty: boolean
  readonly updatedAt: number
}

export interface RecoveryDraft {
  readonly version: 1
  readonly documentId: string
  readonly revision: number
  readonly path: string | null
  readonly title: string
  readonly content: string
  readonly dirty: boolean
  readonly updatedAt: number
}

export type DraftRefusal = 'stale-document' | 'stale-revision' | 'too-large'

export type DraftMutation =
  | { readonly ok: true; readonly snapshot: DraftSnapshot }
  | { readonly ok: false; readonly reason: DraftRefusal; readonly snapshot: DraftSnapshot }

export interface UpdateDraftInput {
  readonly documentId: string
  readonly expectedRevision: number
  readonly title: string
  readonly content: string
}

export interface KeyedDraftInput {
  readonly draftKey: string
}

export interface KeyedUpdateDraftInput extends UpdateDraftInput, KeyedDraftInput {}

export interface StudioOpenRequest {
  readonly closeDraftKey?: string
  readonly serial: number
  readonly draftKey: string | null
}
