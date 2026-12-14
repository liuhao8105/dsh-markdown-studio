import { currentVault, listNotes, readNote, openNote, saveNote } from './vault.ts'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { DraftMutation, KeyedDraftInput, KeyedUpdateDraftInput, DraftSnapshot, RecoveryDraft, StudioOpenRequest, UpdateDraftInput } from './contracts.ts'
import { DraftState } from './draft-state.ts'
import { RecoveryStore } from './persistence.ts'
import type { RecoveryLoadResult } from './persistence.ts'
import { createMarkdownStudioTool, dispatchStudioAction } from './tool.ts'
import type { StudioActionArgs, StudioActionResult } from './tool.ts'

export interface RecoveryPort {
  load(): Promise<RecoveryLoadResult>
  save(draft: RecoveryDraft): Promise<void>
}

export interface StudioRemoteSnapshot extends DraftSnapshot {
  readonly diagnostic?: string
}

export type StudioRemoteUpdateResult = DraftMutation & { readonly diagnostic?: string }

export interface MarkdownStudioRuntimeOptions {
  readonly store: RecoveryPort
  readonly maxContentBytes: number
}

// A connected client can ask for a snapshot with any draft key. Keep that from
// becoming an unbounded in-memory map by capping live drafts; closing a tab
// (or creating new ones) frees/reuses the room in normal use.
export const MAX_LIVE_DRAFTS = 64

export class MarkdownStudioRuntime {
  private diagnostic: string | undefined
  private readonly states = new Map<string, DraftState>()
  private recovered: RecoveryDraft | undefined
  private activeKey: string | undefined
  private persistQueue: Promise<void> = Promise.resolve()
  private request: StudioOpenRequest = { serial: 0, draftKey: null }

  private constructor(
    private readonly store: RecoveryPort,
    private readonly maxContentBytes: number,
    diagnostic?: string,
    recovered?: RecoveryDraft,
  ) {
    this.diagnostic = diagnostic
    this.recovered = recovered
  }

  static async create(options: MarkdownStudioRuntimeOptions): Promise<MarkdownStudioRuntime> {
    const loaded = await options.store.load()
    return new MarkdownStudioRuntime(
      options.store,
      options.maxContentBytes,
      loaded.diagnostic,
      loaded.draft,
    )
  }

  snapshot(draftKey: string): StudioRemoteSnapshot {
    return this.withDiagnostic(this.stateFor(draftKey).snapshot())
  }

  async update(draftKey: string, input: UpdateDraftInput): Promise<StudioRemoteUpdateResult> {
    const state = this.stateFor(draftKey)
    const mutation = state.update(input)
    if (mutation.ok) await this.persistSafely(state)
    return { ...mutation, ...(this.diagnostic === undefined ? {} : { diagnostic: this.diagnostic }) }
  }

  async activate(draftKey: string): Promise<StudioRemoteSnapshot> {
    this.activeKey = draftKey
    const state = this.stateFor(draftKey)
    await this.persistSafely(state)
    return this.withDiagnostic(state.snapshot())
  }

  async release(draftKey: string): Promise<void> {
    const closed = this.states.get(draftKey)
    if (closed === undefined) return
    // Closing a tab releases its live state, never its recovery copy.
    this.states.delete(draftKey)
    if (this.activeKey === draftKey) this.activeKey = undefined
    await this.persistSafely(closed)
  }

  recoverDraft(): { restored: boolean } {
    const recovery = this.recovered
    if (recovery === undefined) return { restored: false }
    this.assertRoomForDraft()
    // Open an independent copy: never replace the current writer or its edits.
    const draftKey = randomUUID()
    const state = this.createState({ ...recovery, documentId: randomUUID(), dirty: true })
    this.states.set(draftKey, state)
    this.request = { serial: this.request.serial + 1, draftKey }
    return { restored: true }
  }

  openRequest(): StudioOpenRequest {
    return this.request
  }

  async action(args: StudioActionArgs): Promise<StudioActionResult> {
    if (args.action === 'close') {
      const key = this.activeKey
      const state = key === undefined ? undefined : this.states.get(key)
      if (key === undefined || state === undefined) return { ...dispatchStudioAction(this.createState(), args), ok: false, reason: 'no-active-draft' }
      this.request = { serial: this.request.serial + 1, draftKey: null, closeDraftKey: key }
      return { ...dispatchStudioAction(state, args), draftKey: key, openRequestId: this.request.serial }
    }
    let draftKey = this.activeKey
    let state: DraftState
    if (['show', 'new', 'open'].includes(args.action)) {
      draftKey = randomUUID()
      this.assertRoomForDraft()
      state = args.action === 'show' && this.states.size === 0
        ? this.createState(this.recovered) : this.createState()
      this.states.set(draftKey, state)
      this.activeKey = draftKey
    } else {
      draftKey ??= randomUUID()
      state = this.stateFor(draftKey)
      this.activeKey = draftKey
    }
    const wrongDraft = args.action === 'mark_saved' && args.draft_key !== undefined && args.draft_key !== draftKey
    const dispatched = wrongDraft
      ? { ...dispatchStudioAction(state, { action: 'status' }), ok: false, reason: 'inactive-draft', openWindow: false }
      : dispatchStudioAction(state, args)
    if (['show', 'new', 'open'].includes(args.action)) {
      this.request = { serial: this.request.serial + 1, draftKey }
    }
    const result: StudioActionResult = {
      ...dispatched,
      action: args.action as StudioActionResult['action'],
      openRequestId: this.request.serial,
      draftKey,
    }
    if (result.ok && ['show', 'new', 'open', 'mark_saved'].includes(result.action)) await this.persistSafely(state)
    return result
  }

  private stateFor(draftKey: string): DraftState {
    const held = this.states.get(draftKey)
    if (held !== undefined) return held
    this.assertRoomForDraft()
    const state = this.createState(this.states.size === 0 ? this.recovered : undefined)
    this.states.set(draftKey, state)
    return state
  }

  private assertRoomForDraft(): void {
    if (this.states.size >= MAX_LIVE_DRAFTS) throw new Error(`活跃草稿数量已达上限（${MAX_LIVE_DRAFTS}），请关闭不用的写作标签后重试。`)
  }

  private createState(recovered?: RecoveryDraft): DraftState {
    return new DraftState({ maxContentBytes: this.maxContentBytes, ...(recovered === undefined ? {} : { recovered }) })
  }

  private withDiagnostic(snapshot: DraftSnapshot): StudioRemoteSnapshot {
    return { ...snapshot, ...(this.diagnostic === undefined ? {} : { diagnostic: this.diagnostic }) }
  }

  private async persistSafely(state: DraftState): Promise<void> {
    const recovery = state.recovery()
    // Merely opening/closing a blank tab must not erase the last article.
    // An intentional edit that clears the same document still persists.
    if (recovery.content === '' && recovery.path === null && recovery.title === '未命名'
      && recovery.documentId !== this.recovered?.documentId) return
    this.recovered = recovery
    const task = this.persistQueue.then(async () => {
      try {
        await this.store.save(recovery)
        this.diagnostic = undefined
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        this.diagnostic = `恢复草稿写入失败：${message}`
      }
    })
    this.persistQueue = task
    await task
  }
}

export interface MarkdownStudioConfig {
  readonly stateFile?: string
  readonly maxContentBytes?: number
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    markdownStudio: MarkdownStudioHost
  }
}

export default class MarkdownStudioHost extends TypertRemoteService {
  static inject = ['typert', 'tools']
  private readonly runtime: Promise<MarkdownStudioRuntime>

  constructor(ctx: Context, config: MarkdownStudioConfig = {}) {
    super(ctx, 'markdownStudio')
    const maxContentBytes = Number.isSafeInteger(config.maxContentBytes) && (config.maxContentBytes as number) > 0
      ? config.maxContentBytes as number
      : 5 * 1024 * 1024
    const stateFile = typeof config.stateFile === 'string' && config.stateFile.length > 0
      ? config.stateFile
      : join(homedir(), '.dsh', 'markdown-studio', 'recovery.json')
    const store = new RecoveryStore({ file: stateFile, maxContentBytes })
    this.runtime = MarkdownStudioRuntime.create({ store, maxContentBytes })
    ctx.effect(() => ctx.tools.register(createMarkdownStudioTool(async args => {
      const runtime = await this.runtime
      return await runtime.action(args)
    })), 'markdown-studio: model tool')
  }

  @Remote('vaultList')
  async vaultList(input: { path: string }) { return listNotes(await currentVault(), input.path) }

  @Remote('vaultOpen')
  async vaultOpen(input: { path: string }) { return openNote(await currentVault(), input.path) }

  @Remote('vaultSave')
  async vaultSave(input: { path: string; revision: string; identity: string; content: string }) {
    return saveNote(await currentVault(), input)
  }

  @Remote('vaultRead')
  async vaultRead(input: { path: string }) { return readNote(await currentVault(), input.path) }

  @Remote('snapshot')
  async snapshot(input: KeyedDraftInput): Promise<StudioRemoteSnapshot> {
    return (await this.runtime).snapshot(input.draftKey)
  }

  @Remote('update')
  async update(input: KeyedUpdateDraftInput): Promise<StudioRemoteUpdateResult> {
    return await (await this.runtime).update(input.draftKey, input)
  }

  @Remote('activate')
  async activate(input: KeyedDraftInput): Promise<StudioRemoteSnapshot> {
    return await (await this.runtime).activate(input.draftKey)
  }

  @Remote('release')
  async release(input: KeyedDraftInput): Promise<KeyedDraftInput> {
    await (await this.runtime).release(input.draftKey)
    return input
  }

  @Remote('recoverDraft')
  async recoverDraft(): Promise<{ restored: boolean }> {
    return (await this.runtime).recoverDraft()
  }

  @Remote('openRequest')
  async openRequest(): Promise<StudioOpenRequest> {
    return (await this.runtime).openRequest()
  }
}
