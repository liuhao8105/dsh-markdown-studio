// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { installStyles } from '../src/client/styles.ts'

describe('Markdown Studio styles', () => {
  let dispose: (() => void) | undefined

  afterEach(() => {
    dispose?.()
    dispose = undefined
  })

  it('uses the session heading size and regular weight for the draft title', () => {
    dispose = installStyles()
    const css = document.querySelector<HTMLStyleElement>('style[data-plugin-css="@wall/dsh-markdown-studio/styles"]')?.textContent ?? ''

    expect(css).toMatch(/\.markdownStudioDocumentTitle\{[^}]*font:400 14px\/20px/)
  })
})
