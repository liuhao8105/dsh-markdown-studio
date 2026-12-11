import type { DraftMutation, KeyedDraftInput, KeyedUpdateDraftInput, StudioOpenRequest } from '../contracts.ts'
import type { StudioRemoteSnapshot } from '../index.ts'

type RemoteResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }

export interface StudioRemoteNamespace {
  snapshot(input: KeyedDraftInput): Promise<RemoteResult<StudioRemoteSnapshot>>
  update(input: KeyedUpdateDraftInput): Promise<RemoteResult<DraftMutation & { readonly diagnostic?: string }>>
  activate(input: KeyedDraftInput): Promise<RemoteResult<StudioRemoteSnapshot>>
  release(input: KeyedDraftInput): Promise<RemoteResult<KeyedDraftInput>>
  recoverDraft?(): Promise<RemoteResult<{ restored: boolean }>>
  openRequest(): Promise<RemoteResult<StudioOpenRequest>>
}

export interface ControllerView {
  readonly draft: StudioRemoteSnapshot | null
  readonly error: string | null
}

export interface PollOptions {
  readonly pollMs?: number
  readonly maxBackoffMs?: number
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) return String(error.message)
  return String(error)
}

export class StudioController {
  private readonly listeners = new Set<() => void>()
  private readonly pollMs: number
  private readonly maxBackoffMs: number
  private view: ControllerView = { draft: null, error: null }
  private running = false
  private generation = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private backoffMs: number
  private readonly beforeClose = new Set<() => void>()
  private editQueue: Promise<void> = Promise.resolve()

  constructor(
    private readonly remote: Pick<StudioRemoteNamespace, 'snapshot' | 'update'> & Partial<Pick<StudioRemoteNamespace, 'activate' | 'release' | 'recoverDraft'>>,
    private readonly draftKey: string,
    private readonly options: PollOptions = {},
  ) {
    this.pollMs = options.pollMs ?? 750
    this.maxBackoffMs = options.maxBackoffMs ?? 6000
    this.backoffMs = this.pollMs
  }

  start(): void {
    if (this.running) return
    this.running = true
    const generation = ++this.generation
    void this.poll(generation)
  }

  stop(): void {
    this.running = false
    this.generation += 1
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = undefined
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  getSnapshot = (): ControllerView => this.view

  edit(input: { readonly title: string; readonly content: string }): Promise<void> {
    const task = this.editQueue.then(async () => {
      const draft = this.view.draft
      if (draft === null) throw new Error('写作器尚未载入草稿')
      if (draft.title === input.title && draft.content === input.content) return
      const response = await this.remote.update({
        draftKey: this.draftKey,
        documentId: draft.documentId,
        expectedRevision: draft.revision,
        title: input.title,
        content: input.content,
      })
      if (!response.ok) {
        this.setView({ ...this.view, error: messageOf(response.error) })
        throw new Error(messageOf(response.error))
      }
      this.setView({
        draft: {
          ...response.value.snapshot,
          ...(response.value.diagnostic === undefined ? {} : { diagnostic: response.value.diagnostic }),
        },
        error: response.value.ok ? null : response.value.reason,
      })
    })
    this.editQueue = task.catch(() => undefined)
    return task
  }

  private async poll(generation: number): Promise<void> {
    if (!this.isCurrent(generation)) return
    let delay = this.pollMs
    try {
      const response = await this.remote.snapshot({ draftKey: this.draftKey })
      if (!this.isCurrent(generation)) return
      if (!response.ok) throw response.error
      const draft = response.value
      this.setView({ draft, error: null })
      this.backoffMs = this.pollMs
    } catch (error) {
      if (!this.isCurrent(generation)) return
      this.setView({ ...this.view, error: messageOf(error) })
      this.backoffMs = Math.min(this.backoffMs * 2, this.maxBackoffMs)
      delay = this.backoffMs
    }
    if (!this.isCurrent(generation)) return
    this.timer = setTimeout(() => { void this.poll(generation) }, delay)
  }

  async activate(): Promise<void> {
    if (this.remote.activate === undefined) return
    const response = await this.remote.activate({ draftKey: this.draftKey })
    if (!response.ok) throw new Error(messageOf(response.error))
    this.setView({ draft: response.value, error: null })
  }

  async recoverDraft(): Promise<boolean> {
    if (this.remote.recoverDraft === undefined) throw new Error('恢复草稿功能尚未加载，请在安装新版后重启 Harness。')
    const response = await this.remote.recoverDraft()
    if (!response.ok) throw new Error(messageOf(response.error))
    return response.value.restored
  }

  registerBeforeClose(flush: () => void): () => void {
    this.beforeClose.add(flush)
    return () => { this.beforeClose.delete(flush) }
  }

  async flush(): Promise<void> {
    for (const flush of this.beforeClose) flush()
    await this.editQueue
    if (this.view.error !== null || this.view.draft?.diagnostic !== undefined) throw new Error(this.view.error ?? this.view.draft?.diagnostic)
  }

  async release(): Promise<void> {
    await this.flush()
    if (this.remote.release === undefined) return
    const response = await this.remote.release({ draftKey: this.draftKey })
    if (!response.ok) throw new Error(messageOf(response.error))
  }

  private isCurrent(generation: number): boolean {
    return this.running && generation === this.generation
  }

  private setView(view: ControllerView): void {
    this.view = view
    for (const listener of this.listeners) listener()
  }
}

export interface OpenCoordinatorOptions extends PollOptions {
  readonly close?: (draftKey: string) => void | Promise<void>
  readonly open: (draftKey: string) => void | Promise<void>
}

export class OpenCoordinator {
  private running = false
  private generation = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private backoffMs: number
  private lastSerial = 0
  private readonly pollMs: number
  private readonly maxBackoffMs: number

  constructor(
    private readonly remote: Pick<StudioRemoteNamespace, 'openRequest'>,
    private readonly options: OpenCoordinatorOptions,
  ) {
    this.pollMs = options.pollMs ?? 750
    this.maxBackoffMs = options.maxBackoffMs ?? 6000
    this.backoffMs = this.pollMs
  }

  start(): void {
    if (this.running) return
    this.running = true
    const generation = ++this.generation
    void this.poll(generation)
  }

  stop(): void {
    this.running = false
    this.generation += 1
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = undefined
  }

  private async poll(generation: number): Promise<void> {
    if (!this.isCurrent(generation)) return
    let delay = this.pollMs
    try {
      const response = await this.remote.openRequest()
      if (!this.isCurrent(generation)) return
      if (!response.ok) throw response.error
      if (response.value.serial > this.lastSerial) {
        if (response.value.closeDraftKey !== undefined) await this.options.close?.(response.value.closeDraftKey)
        else if (response.value.draftKey !== null) await this.options.open(response.value.draftKey)
        this.lastSerial = response.value.serial
      }
      this.backoffMs = this.pollMs
    } catch {
      if (!this.isCurrent(generation)) return
      this.backoffMs = Math.min(this.backoffMs * 2, this.maxBackoffMs)
      delay = this.backoffMs
    }
    if (!this.isCurrent(generation)) return
    this.timer = setTimeout(() => { void this.poll(generation) }, delay)
  }

  private isCurrent(generation: number): boolean {
    return this.running && generation === this.generation
  }
}
