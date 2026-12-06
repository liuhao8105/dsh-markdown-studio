import { describe, expect, it } from 'vitest'
import { TYPERT_REMOTE } from '../src/remote-client.ts'

function accepts(schema: { parse(value: unknown): unknown }, value: unknown): boolean {
  try {
    schema.parse(value)
    return true
  } catch {
    return false
  }
}

const snapshot = {
  documentId: 'doc-1',
  revision: 2,
  stateVersion: 3,
  openRequestId: 1,
  path: '/notes/a.md',
  title: 'a.md',
  content: '# A',
  dirty: true,
  updatedAt: 1234,
}

describe('Typert Remote contract', () => {
  it('publishes keyed draft lifecycle and open-request methods', () => {
    expect(Object.keys(TYPERT_REMOTE.methods).sort()).toEqual([
      'markdownStudio/activate',
      'markdownStudio/openRequest',
      'markdownStudio/recoverDraft',
      'markdownStudio/release',
      'markdownStudio/snapshot',
      'markdownStudio/update',
      'markdownStudio/vaultList',
      'markdownStudio/vaultOpen',
      'markdownStudio/vaultRead',
      'markdownStudio/vaultSave',
    ])
  })

  it('publishes a bounded recovery result with no file-write parameters', () => {
    const method = TYPERT_REMOTE.methods['markdownStudio/recoverDraft']!
    const result = method.result.create()
    expect(accepts(result, { restored: true })).toBe(true)
    expect(accepts(result, { restored: false })).toBe(true)
    expect(accepts(result, { restored: 'yes' })).toBe(false)
    expect(accepts(result, { restored: true, content: 'extra' })).toBe(false)
  })

  it('accepts a complete update and rejects missing, negative, or extra fields', () => {
    const input = TYPERT_REMOTE.methods['markdownStudio/update']!.input({ strict: true }).create()

    expect(accepts(input, { input: { draftKey: 'tab-a', documentId: 'doc-1', expectedRevision: 2, title: '标题', content: 'next' } })).toBe(true)
    expect(accepts(input, { input: { documentId: 'doc-1', content: 'next' } })).toBe(false)
    expect(accepts(input, { input: { documentId: 'doc-1', expectedRevision: -1, title: '标题', content: 'next' } })).toBe(false)
    expect(accepts(input, { input: { documentId: 'doc-1', expectedRevision: 2, title: '标题', content: 'next', extra: true } })).toBe(false)
  })

  it('rejects remote content above the five-megabyte UTF-8 limit', () => {
    const input = TYPERT_REMOTE.methods['markdownStudio/update']!.input({ strict: true }).create()

    const result = accepts(input, {
      input: { draftKey: 'tab-a', documentId: 'doc-1', expectedRevision: 2, title: '标题', content: '墙'.repeat(1_747_627) },
    })

    expect(result).toBe(false)
  })

  it('validates complete snapshot and update results', () => {
    const snapshotResult = TYPERT_REMOTE.methods['markdownStudio/snapshot']!.result.create()
    const updateResult = TYPERT_REMOTE.methods['markdownStudio/update']!.result.create()

    expect(accepts(snapshotResult, { ...snapshot, diagnostic: 'recovered' })).toBe(true)
    expect(accepts(snapshotResult, { ...snapshot, revision: -1 })).toBe(false)
    expect(accepts(updateResult, { ok: true, snapshot })).toBe(true)
    expect(accepts(updateResult, { ok: false, reason: 'stale-document', snapshot })).toBe(true)
    expect(accepts(updateResult, { ok: false, snapshot })).toBe(false)
  })
})
