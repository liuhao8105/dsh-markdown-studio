import type { DraftMutation, UpdateDraftInput } from '../contracts.ts'
import type { StudioRemoteSnapshot } from '../index.ts'

type RemoteResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }

export interface StudioRemoteNamespace {
  snapshot(): Promise<RemoteResult<StudioRemoteSnapshot>>
  update(input: UpdateDraftInput): Promise<RemoteResult<DraftMutation & { readonly diagnostic?: string }>>
}

export interface ControllerView {
  readonly draft: StudioRemoteSnapshot | null
  readonly error: string | null
}

export interface StudioControllerOptions {
  readonly open: () => void | Promise<void>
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
  private lastOpenRequestId = 0
  private editQueue: Promise<void> = Promise.resolve()

  constructor(
    private readonly remote: StudioRemoteNamespace,
    private readonly options: StudioControllerOptions,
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

  edit(content: string): Promise<void> {
    const task = this.editQueue.then(async () => {
      const draft = this.view.draft
      if (draft === null) throw new Error('写作器尚未载入草稿')
      if (draft.content === content) return
      const response = await this.remote.update({
        documentId: draft.documentId,
        expectedRevision: draft.revision,
        content,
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
      const response = await this.remote.snapshot()
      if (!this.isCurrent(generation)) return
      if (!response.ok) throw response.error
      const draft = response.value
      this.setView({ draft, error: null })
      if (draft.openRequestId > this.lastOpenRequestId) {
        this.lastOpenRequestId = draft.openRequestId
        await this.options.open()
      }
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

  private isCurrent(generation: number): boolean {
    return this.running && generation === this.generation
  }

  private setView(view: ControllerView): void {
    this.view = view
    for (const listener of this.listeners) listener()
  }
}
