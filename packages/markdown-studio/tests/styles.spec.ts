// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { installStyles } from '../src/client/styles.ts'

describe('Markdown Studio styles', () => {
  let dispose: (() => void) | undefined

  afterEach(() => {
    dispose?.()
    dispose = undefined
  })

  it('styles the draft heading and the date tab independently', () => {
    dispose = installStyles()
    const css = document.querySelector<HTMLStyleElement>('style[data-plugin-css="@wall/dsh-markdown-studio/styles"]')?.textContent ?? ''

    expect(css).toMatch(/\.markdownStudioDocumentTitle\{[^}]*font:700 1\.5em\/1\.25/)
    expect(css).toMatch(/\.markdownStudioTabTitle\{[^}]*font-size:14px;font-weight:400/)
  })
})
