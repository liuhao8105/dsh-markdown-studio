import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OpenCoordinator, StudioController } from '../src/client/controller.ts'
import type { StudioRemoteSnapshot } from '../src/index.ts'

function snapshot(overrides: Partial<StudioRemoteSnapshot> = {}): StudioRemoteSnapshot {
  return {
    documentId: 'doc-1',
    revision: 1,
    stateVersion: 1,
    openRequestId: 0,
    path: null,
    title: '未命名',
    content: 'one',
    dirty: true,
    updatedAt: 100,
    ...overrides,
  }
}

describe('StudioController', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('opens exactly once for each new keyed open request', async () => {
    const remote = {
      openRequest: vi.fn()
        .mockResolvedValueOnce({ ok: true, value: { serial: 1, draftKey: 'draft-a' } })
        .mockResolvedValueOnce({ ok: true, value: { serial: 1, draftKey: 'draft-a' } })
        .mockResolvedValueOnce({ ok: true, value: { serial: 2, draftKey: 'draft-b' } }),
    }
    const open = vi.fn()
    const controller = new OpenCoordinator(remote, { open, pollMs: 100, maxBackoffMs: 800 })

    controller.start()
    await vi.runOnlyPendingTimersAsync()
    await vi.runOnlyPendingTimersAsync()

    expect(open).toHaveBeenNthCalledWith(1, 'draft-a')
    expect(open).toHaveBeenNthCalledWith(2, 'draft-b')
    controller.stop()
  })

  it('serializes edits and uses the revision returned by the previous edit', async () => {
    const remote = {
      snapshot: vi.fn().mockResolvedValue({ ok: true, value: snapshot() }),
      update: vi.fn()
        .mockResolvedValueOnce({ ok: true, value: { ok: true, snapshot: snapshot({ revision: 2, title: '标题二', content: 'two' }) } })
        .mockResolvedValueOnce({ ok: true, value: { ok: true, snapshot: snapshot({ revision: 3, title: '标题三', content: 'three' }) } }),
    }
    const controller = new StudioController(remote, 'tab-a', { pollMs: 100, maxBackoffMs: 800 })
    controller.start()
    await vi.advanceTimersByTimeAsync(0)

    await Promise.all([
      controller.edit({ title: '标题二', content: 'two' }),
      controller.edit({ title: '标题三', content: 'three' }),
    ])

    expect(remote.update).toHaveBeenNthCalledWith(1, {
      draftKey: 'tab-a',
      documentId: 'doc-1', expectedRevision: 1, title: '标题二', content: 'two',
    })
    expect(remote.update).toHaveBeenNthCalledWith(2, {
      draftKey: 'tab-a',
      documentId: 'doc-1', expectedRevision: 2, title: '标题三', content: 'three',
    })
    expect(controller.getSnapshot().draft?.content).toBe('three')
    expect(controller.getSnapshot().draft?.title).toBe('标题三')
    controller.stop()
  })

  it('flushes the debounce buffer and waits for the final edit before releasing', async () => {
    let finish!: (value: unknown) => void
    const remote = {
      snapshot: vi.fn().mockResolvedValue({ ok: true, value: snapshot() }),
      update: vi.fn(() => new Promise(resolve => { finish = resolve })),
      release: vi.fn().mockResolvedValue({ ok: true, value: { draftKey: 'tab-a' } }),
    }
    const controller = new StudioController(remote as never, 'tab-a')
    controller.start()
    await vi.advanceTimersByTimeAsync(0)
    controller.registerBeforeClose(() => { void controller.edit({ title: '最后一笔', content: '关闭前刚写完' }) })
    const closing = controller.release()
    await Promise.resolve()
    expect(remote.update).toHaveBeenCalledWith(expect.objectContaining({ content: '关闭前刚写完' }))
    expect(remote.release).not.toHaveBeenCalled()
    finish({ ok: true, value: { ok: true, snapshot: snapshot({ revision: 2, content: '关闭前刚写完' }) } })
    await closing
    expect(remote.release).toHaveBeenCalledOnce()
    controller.stop()
  })

  it('delegates recovery without editing the active draft', async () => {
    const remote = { snapshot: vi.fn(), update: vi.fn(), recoverDraft: vi.fn().mockResolvedValue({ ok: true, value: { restored: true } }) }
    const controller = new StudioController(remote, 'tab-a')
    expect(await controller.recoverDraft()).toBe(true)
    expect(remote.recoverDraft).toHaveBeenCalledOnce()
    expect(remote.update).not.toHaveBeenCalled()
  })

  it('reports a failed recovery request', async () => {
    const remote = { snapshot: vi.fn(), update: vi.fn(), recoverDraft: vi.fn().mockResolvedValue({ ok: false, error: new Error('offline') }) }
    await expect(new StudioController(remote, 'tab-a').recoverDraft()).rejects.toThrow('offline')
  })

  it('backs off after a Remote failure and recovers without an unhandled rejection', async () => {
    const remote = {
      snapshot: vi.fn()
        .mockResolvedValueOnce({ ok: false, error: new Error('offline') })
        .mockResolvedValueOnce({ ok: true, value: snapshot() }),
      update: vi.fn(),
    }
    const controller = new StudioController(remote, 'tab-a', { pollMs: 100, maxBackoffMs: 800 })

    controller.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(controller.getSnapshot().error).toContain('offline')
    expect(remote.snapshot).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(199)
    expect(remote.snapshot).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(remote.snapshot).toHaveBeenCalledTimes(2)
    expect(controller.getSnapshot().error).toBeNull()
    controller.stop()
  })

  it('stops scheduling polls after disposal', async () => {
    const remote = {
      snapshot: vi.fn().mockResolvedValue({ ok: true, value: snapshot() }),
      update: vi.fn(),
    }
    const controller = new StudioController(remote, 'tab-a', { pollMs: 100, maxBackoffMs: 800 })

    controller.start()
    await vi.advanceTimersByTimeAsync(0)
    controller.stop()
    await vi.advanceTimersByTimeAsync(1000)

    expect(remote.snapshot).toHaveBeenCalledTimes(1)
  })
})
