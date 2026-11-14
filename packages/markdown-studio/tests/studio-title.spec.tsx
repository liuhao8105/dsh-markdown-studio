// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StudioTitle } from '../src/client/StudioTitle.tsx'

describe('StudioTitle', () => {
  afterEach(() => vi.useRealTimers())

  it('shows the date-prefixed title and reveals the full label on hover', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 14, 12, 0))
    const view = {
      draft: {
        documentId: 'doc-1', revision: 2, stateVersion: 2, openRequestId: 1,
        path: null, title: '这是一个很长的完整标题', content: '正文', dirty: true, updatedAt: 1,
      },
      error: null,
    }
    const controller = {
      subscribe: vi.fn(() => () => undefined),
      getSnapshot: vi.fn(() => view),
    }
    render(<StudioTitle controller={controller as never} />)

    const tabTitle = screen.getByLabelText('2026-11-14 这是一个很长的完整标题')
    expect(tabTitle.textContent).toBe('2026-11-14 这是一个很长的完整标题')
    fireEvent.mouseEnter(tabTitle)
    expect(screen.getByRole('tooltip').textContent).toBe('2026-11-14 这是一个很长的完整标题')
    fireEvent.mouseLeave(tabTitle)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
