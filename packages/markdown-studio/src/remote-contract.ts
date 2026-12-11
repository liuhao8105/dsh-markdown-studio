import { z } from 'zod'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import type { TypertRemoteSpec } from '@deepseek-ai/dsh-typert-protocol'

export const MAX_REMOTE_CONTENT_BYTES = 5 * 1024 * 1024

const content = z.string().refine(
  value => new TextEncoder().encode(value).byteLength <= MAX_REMOTE_CONTENT_BYTES,
  { message: `content exceeds ${MAX_REMOTE_CONTENT_BYTES} UTF-8 bytes` },
)

const snapshot = z.object({
  documentId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  stateVersion: z.number().int().nonnegative(),
  openRequestId: z.number().int().nonnegative(),
  path: z.string().nullable(),
  title: z.string(),
  content,
  dirty: z.boolean(),
  updatedAt: z.number().int().nonnegative(),
  diagnostic: z.string().optional(),
}).strict()

const updateInput = z.object({
  draftKey: z.string().min(1),
  documentId: z.string().min(1),
  expectedRevision: z.number().int().nonnegative(),
  title: z.string().max(512),
  content,
}).strict()

const keyedInput = z.object({ draftKey: z.string().min(1) }).strict()
const openRequest = z.object({
  closeDraftKey: z.string().min(1).optional(),
  serial: z.number().int().nonnegative(),
  draftKey: z.string().min(1).nullable(),
}).strict()

const updateResult = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), snapshot, diagnostic: z.string().optional() }).strict(),
  z.object({
    ok: z.literal(false),
    reason: z.enum(['stale-document', 'stale-revision', 'too-large']),
    snapshot,
    diagnostic: z.string().optional(),
  }).strict(),
])

function codec(typeSymbol: string, create: () => z.ZodType) {
  return { mode: 'strict' as const, typeSymbol, create }
}

function vaultMethod(name: string, result: () => z.ZodType, save = false) {
  const input = codec('@wall/dsh-markdown-studio#' + (save ? 'VaultSave' : 'VaultPath'), () => {
    const schema = z.object({ path: z.string().max(4096) })
    return save ? schema.extend({ revision: z.string().length(64), identity: z.string().length(64), content }).strict() : schema.strict()
  })
  return {
    service: 'markdownStudio', description: name, invocation: { kind: 'direct' as const },
    parameters: [{ name: 'input', source: 'json' as const, codec: input, strictCodec: input }],
    result: codec('@wall/dsh-markdown-studio#' + name, result),
  }
}

const spec = {
  package: '@wall/dsh-markdown-studio',
  methods: {
    'markdownStudio/vaultList': vaultMethod('VaultEntries', () => z.array(z.object({ name: z.string(), folder: z.boolean() }))),
    'markdownStudio/vaultOpen': vaultMethod('VaultSnapshot', () => z.object({ content, revision: z.string(), identity: z.string() })),
    'markdownStudio/vaultSave': vaultMethod('VaultRevision', () => z.string(), true),
    'markdownStudio/vaultRead': vaultMethod('VaultNote', () => content),
    'markdownStudio/snapshot': {
      service: 'markdownStudio',
      description: 'Read the current bounded Markdown draft and window-open request.',
      invocation: { kind: 'direct' },
      parameters: [{
        name: 'input', source: 'json',
        codec: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput),
        strictCodec: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput),
      }],
      result: codec('@wall/dsh-markdown-studio#StudioRemoteSnapshot', () => snapshot),
    },
    'markdownStudio/update': {
      service: 'markdownStudio',
      description: 'Replace the current draft only when document identity and revision still match.',
      invocation: { kind: 'direct' },
      parameters: [{
        name: 'input',
        source: 'json',
        codec: codec('@wall/dsh-markdown-studio#UpdateDraftInput', () => updateInput),
        strictCodec: codec('@wall/dsh-markdown-studio#UpdateDraftInput', () => updateInput),
      }],
      result: codec('@wall/dsh-markdown-studio#StudioRemoteUpdateResult', () => updateResult),
    },
    'markdownStudio/activate': {
      service: 'markdownStudio', description: 'Mark one writer tab as the model tool target.', invocation: { kind: 'direct' },
      parameters: [{ name: 'input', source: 'json', codec: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput), strictCodec: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput) }],
      result: codec('@wall/dsh-markdown-studio#StudioRemoteSnapshot', () => snapshot),
    },
    'markdownStudio/release': {
      service: 'markdownStudio', description: 'Release one closed writer tab draft.', invocation: { kind: 'direct' },
      parameters: [{ name: 'input', source: 'json', codec: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput), strictCodec: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput) }],
      result: codec('@wall/dsh-markdown-studio#KeyedDraftInput', () => keyedInput),
    },
    'markdownStudio/recoverDraft': {
      service: 'markdownStudio', description: 'Open the latest recovery draft as an independent writer tab without replacing current edits.', invocation: { kind: 'direct' },
      parameters: [],
      result: codec('@wall/dsh-markdown-studio#RecoveryResult', () => z.object({ restored: z.boolean() }).strict()),
    },
    'markdownStudio/openRequest': {
      service: 'markdownStudio', description: 'Read the latest model-requested writer tab.', invocation: { kind: 'direct' },
      parameters: [],
      result: codec('@wall/dsh-markdown-studio#StudioOpenRequest', () => openRequest),
    },
  },
} as const satisfies TypertRemoteSpec

export const TYPERT_REMOTE = createTypertRemoteInfo(spec, z)
