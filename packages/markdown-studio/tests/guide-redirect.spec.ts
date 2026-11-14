import { describe, expect, it } from 'vitest'
import { shouldCreateWriterFromGuide } from '../src/client/guide-redirect.tsx'

describe('guide plus routing', () => {
  it('redirects the guide only when the mounted session already has a writer', () => {
    const tabs = [
      { sessionId: 'session-a', tabId: 'writer-a', kind: 'markdown-studio', contentId: 'sidebar://markdown-studio/a' },
      { sessionId: 'session-b', tabId: 'writer-b', kind: 'markdown-studio', contentId: 'sidebar://markdown-studio/b' },
    ]

    expect(shouldCreateWriterFromGuide(tabs, 'session-a', 1)).toBe(true)
    expect(shouldCreateWriterFromGuide(tabs, 'session-a', 0)).toBe(false)
    expect(shouldCreateWriterFromGuide(tabs, 'session-c', 1)).toBe(false)
    expect(shouldCreateWriterFromGuide(tabs, undefined, 1)).toBe(false)
  })
})
