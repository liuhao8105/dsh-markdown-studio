import { ToolArgsError, defineTool } from '@deepseek-ai/dsh-tools'
import type { DraftMutation, DraftSnapshot } from './contracts.ts'
import type { DraftState } from './draft-state.ts'

export type StudioAction = 'show' | 'new' | 'open' | 'prepare_save' | 'mark_saved' | 'status'

export interface StudioActionArgs {
  readonly action: string
  readonly file_path?: string
  readonly title?: string
  readonly content?: string
  readonly expected_revision?: number
}

export interface StudioActionResult {
  readonly ok: boolean
  readonly action: StudioAction
  readonly documentId: string
  readonly revision: number
  readonly stateVersion: number
  readonly openRequestId: number
  readonly path: string | null
  readonly title: string
  readonly dirty: boolean
  readonly draftKey?: string
  readonly reason?: string
  readonly content?: string
  readonly instruction?: string
}

export class StudioActionError extends Error {
  override name = 'StudioActionError'
}

function nonBlankPath(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new StudioActionError('file_path 不能为空')
  }
  return value
}

function resultOf(action: StudioAction, snapshot: DraftSnapshot, extra: Partial<StudioActionResult> = {}): StudioActionResult {
  return {
    ok: true,
    action,
    documentId: snapshot.documentId,
    revision: snapshot.revision,
    stateVersion: snapshot.stateVersion,
    openRequestId: snapshot.openRequestId,
    path: snapshot.path,
    title: snapshot.title,
    dirty: snapshot.dirty,
    ...extra,
  }
}

function mutationResult(action: StudioAction, mutation: DraftMutation): StudioActionResult {
  return resultOf(action, mutation.snapshot, mutation.ok ? {} : { ok: false, reason: mutation.reason })
}

export function dispatchStudioAction(state: DraftState, args: StudioActionArgs): StudioActionResult {
  switch (args.action) {
    case 'show':
      return resultOf('show', state.show())
    case 'new':
      return mutationResult('new', state.newDocument({
        content: args.content ?? '',
        ...(args.title === undefined ? {} : { title: args.title }),
      }))
    case 'open': {
      const path = nonBlankPath(args.file_path)
      if (typeof args.content !== 'string') throw new StudioActionError('open 需要 content')
      return mutationResult('open', state.openDocument({
        path,
        content: args.content,
        ...(args.title === undefined ? {} : { title: args.title }),
      }))
    }
    case 'prepare_save': {
      const snapshot = state.snapshot()
      return resultOf('prepare_save', snapshot, {
        content: snapshot.content,
        instruction: '请使用 Harness 已有 write 工具写入目标路径；成功后以同一 revision 调用 mark_saved。',
      })
    }
    case 'mark_saved': {
      const path = nonBlankPath(args.file_path)
      if (!Number.isSafeInteger(args.expected_revision) || (args.expected_revision as number) < 0) {
        throw new StudioActionError('mark_saved 需要 expected_revision')
      }
      return mutationResult('mark_saved', state.markSaved({
        expectedRevision: args.expected_revision as number,
        path,
      }))
    }
    case 'status':
      return resultOf('status', state.snapshot())
    default:
      throw new StudioActionError(`不支持的 action：${args.action}`)
  }
}

export function createMarkdownStudioTool(
  executeAction: (args: StudioActionArgs) => Promise<StudioActionResult>,
) {
  return defineTool({
    name: 'markdown_studio',
    description: '控制右侧栏 Markdown 写作器。用户明确了文章标题时，在 new/open 中传入 title。打开文件：先用 read 读取，再以 open 传入 file_path 和 content。保存：先调用 prepare_save 取得正文和 revision，再用 write 写入；write 成功后调用 mark_saved。此工具本身不读写用户文件。',
    parameters: {
      action: {
        type: 'string',
        required: true,
        enum: ['show', 'new', 'open', 'prepare_save', 'mark_saved', 'status'],
        description: '要执行的写作器动作。',
      },
      file_path: { type: 'string', description: 'open 或 mark_saved 使用的文件路径。' },
      title: { type: 'string', description: 'new/open 可选；用户在对话中明确指定的文章标题。' },
      content: { type: 'string', description: 'open/new 使用的完整 Markdown 正文。' },
      expected_revision: { type: 'number', description: 'mark_saved 使用的 prepare_save 修订号。' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', required: true },
          action: { type: 'string', required: true, enum: ['show', 'new', 'open', 'prepare_save', 'mark_saved', 'status'] },
          documentId: { type: 'string', required: true },
          revision: { type: 'number', required: true },
          stateVersion: { type: 'number', required: true },
          openRequestId: { type: 'number', required: true },
          path: { required: true, oneOf: [{ type: 'string' }, { type: 'null' }] },
          title: { type: 'string', required: true },
          dirty: { type: 'boolean', required: true },
          draftKey: { type: 'string' },
          reason: { type: 'string' },
          content: { type: 'string' },
          instruction: { type: 'string' },
        },
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args) {
      try {
        return await executeAction(args)
      } catch (error) {
        if (error instanceof StudioActionError) throw new ToolArgsError([error.message])
        throw error
      }
    },
  })
}
