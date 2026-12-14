import { describe, expect, it } from 'vitest'
import { isSafeMarkdownLink } from '../src/client/url-safety.ts'

describe('Markdown link URL allowlist', () => {
  it('keeps ordinary links, mail links and relative links', () => {
    for (const href of ['https://example.com/a', 'http://example.com', 'mailto:a@example.com', 'tel:+123456', 'note.md', './note.md', '../note.md', '#heading', '//example.com/a']) {
      expect(isSafeMarkdownLink(href), href).toBe(true)
    }
  })

  it('rejects script-capable and local-file schemes regardless of case or surrounding whitespace', () => {
    for (const href of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', '  javascript:alert(1)  ', 'java\tscript:alert(1)', 'java\u200bscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', 'file:///etc/passwd']) {
      expect(isSafeMarkdownLink(href), href).toBe(false)
    }
    expect(isSafeMarkdownLink(null)).toBe(false)
  })
})
