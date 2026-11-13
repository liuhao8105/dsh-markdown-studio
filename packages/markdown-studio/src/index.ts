import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { DraftMutation, DraftSnapshot, RecoveryDraft, UpdateDraftInput } from './contracts.ts'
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

export class MarkdownStudioRuntime {
  private diagnostic: string | undefined

  private constructor(
    private readonly state: DraftState,
    private readonly store: RecoveryPort,
    diagnostic?: string,
  ) {
    this.diagnostic = diagnostic
  }

  static async create(options: MarkdownStudioRuntimeOptions): Promise<MarkdownStudioRuntime> {
    const loaded = await options.store.load()
    return new MarkdownStudioRuntime(
      new DraftState({
        maxContentBytes: options.maxContentBytes,
        ...(loaded.draft === undefined ? {} : { recovered: loaded.draft }),
      }),
      options.store,
      loaded.diagnostic,
    )
  }

  snapshot(): StudioRemoteSnapshot {
    return { ...this.state.snapshot(), ...(this.diagnostic === undefined ? {} : { diagnostic: this.diagnostic }) }
  }

  async update(input: UpdateDraftInput): Promise<StudioRemoteUpdateResult> {
    const mutation = this.state.update(input)
    if (mutation.ok) await this.persistSafely()
    return { ...mutation, ...(this.diagnostic === undefined ? {} : { diagnostic: this.diagnostic }) }
  }

  async action(args: StudioActionArgs): Promise<StudioActionResult> {
    const result = dispatchStudioAction(this.state, args)
    if (result.ok && ['new', 'open', 'mark_saved'].includes(result.action)) await this.persistSafely()
    return result
  }

  private async persistSafely(): Promise<void> {
    try {
      await this.store.save(this.state.recovery())
      this.diagnostic = undefined
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.diagnostic = `恢复草稿写入失败：${message}`
    }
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

  @Remote('snapshot')
  async snapshot(): Promise<StudioRemoteSnapshot> {
    return (await this.runtime).snapshot()
  }

  @Remote('update')
  async update(input: UpdateDraftInput): Promise<StudioRemoteUpdateResult> {
    return await (await this.runtime).update(input)
  }
}
