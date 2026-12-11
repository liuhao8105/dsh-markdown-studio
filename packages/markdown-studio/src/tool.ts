import { ToolArgsError, defineTool } from '@deepseek-ai/dsh-tools'
import type { DraftMutation, DraftSnapshot } from './contracts.ts'
import type { DraftState } from './draft-state.ts'

export type StudioAction = 'close' | 'show' | 'new' | 'open' | 'save_current' | 'prepare_save' | 'mark_saved' | 'status'

export interface StudioActionArgs {
  readonly action: string
  readonly file_path?: string
  readonly title?: string
  readonly content?: string
  readonly expected_revision?: number
  readonly draft_key?: string
  readonly document_id?: string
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
  readonly openWindow?: boolean
  readonly requiresPath?: boolean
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
    case 'close':
      return resultOf('close', state.snapshot(), { openWindow: false, instruction: '已请求关闭当前写作标签；等待客户端执行，不代表已关闭。不关闭 Harness，不删除文章或恢复草稿。' })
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
    case 'save_current':
    case 'prepare_save': {
      const snapshot = state.snapshot()
      return resultOf(args.action, snapshot, {
        content: snapshot.content,
        openWindow: false,
        requiresPath: snapshot.path === null,
        instruction: '这是当前活动写作器的完整 Markdown 内容。保存或排版后保存都不得调用 show、new、open，不得新建写作窗口，也不得把结果另开窗口展示。用户未指定其他保存对象时，以此 content 为唯一原文；用户指定了保存路径时直接写入该路径，否则 path 非空时写回 path，二者都没有时只询问保存路径。写入后读回核对，再用原 draftKey、documentId 和 revision 调用 mark_saved。若排版改变正文，把磁盘读回的完整正文作为 content 传入 mark_saved，使当前编辑器同步；若返回失败，说明已落盘但未同步。',
      })
    }
    case 'mark_saved': {
      const path = nonBlankPath(args.file_path)
      if (!Number.isSafeInteger(args.expected_revision) || (args.expected_revision as number) < 0) {
        throw new StudioActionError('mark_saved 需要 expected_revision')
      }
      if (args.content !== undefined && (!args.document_id || !args.draft_key)) {
        throw new StudioActionError('排版保存需要原 draft_key 和 document_id')
      }
      const mutation = state.markSaved({
        expectedRevision: args.expected_revision as number,
        path,
        ...(args.document_id === undefined ? {} : { documentId: args.document_id }),
        ...(args.content === undefined ? {} : { content: args.content }),
      })
      return { ...mutationResult('mark_saved', mutation), openWindow: false }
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
    description: '控制右侧栏 Markdown 写作器。用户要求关闭写作窗口、关闭编辑器时调用 close；只关闭当前活动写作标签，不关闭 Harness，不删除文件。用户明确了文章标题时，在 new/open 中传入 title。打开文件：先用 read 读取，再以 open 传入 file_path 和 content。保存默认规则：只要写作窗口已打开，用户说“保存”“保存一下”“排版后保存”等且没有明确指定其他内容时，必须调用 save_current，取得当前活动写作器的完整 Markdown 正文和 revision；禁止改用聊天消息、旧草稿或自行重建正文。保存与排版后保存只能直接写入用户指定路径或当前 path，不得调用 show/new/open，不得新建窗口或另行展示正文；两者都没有路径时只询问保存路径。写入并读回核对后调用 mark_saved，传入 save_current 的 draftKey、documentId 和 revision。排版改变正文时，另传磁盘读回的完整 content，成功后同一个标签会同步排版结果；若修订冲突或切换标签导致失败，报告已写入文件、未同步编辑器。prepare_save 是兼容旧流程的同义动作。此工具本身不读写用户文件。',
    parameters: {
      action: {
        type: 'string',
        required: true,
        enum: ['close', 'show', 'new', 'open', 'save_current', 'prepare_save', 'mark_saved', 'status'],
        description: '要执行的写作器动作。未指定保存对象时使用 save_current 保存当前活动写作器。',
      },
      file_path: { type: 'string', description: 'open 或 mark_saved 使用的文件路径。' },
      title: { type: 'string', description: 'new/open 可选；用户在对话中明确指定的文章标题。' },
      content: { type: 'string', description: 'open/new 使用的完整 Markdown 正文；排版保存时传给 mark_saved 的已落盘完整正文。' },
      expected_revision: { type: 'number', description: 'save_current 返回的修订号。' },
      draft_key: { type: 'string', description: 'save_current 返回的 draftKey。' },
      document_id: { type: 'string', description: 'save_current 返回的 documentId。' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', required: true },
          action: { type: 'string', required: true, enum: ['close', 'show', 'new', 'open', 'save_current', 'prepare_save', 'mark_saved', 'status'] },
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
          openWindow: { type: 'boolean' },
          requiresPath: { type: 'boolean' },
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
