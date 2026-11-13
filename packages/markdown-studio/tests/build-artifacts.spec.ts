// @vitest-environment jsdom
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const packageDir = resolve(import.meta.dirname, '..')
const workspaceDir = resolve(packageDir, '../..')

beforeAll(() => {
  execFileSync('/opt/homebrew/bin/pnpm', ['--filter', '@wall/dsh-markdown-studio', 'build'], {
    cwd: workspaceDir,
    stdio: 'pipe',
  })
})

describe('built plugin artifacts', () => {
  it('imports the Host entry and publishes its service class', async () => {
    const host = await import(`${resolve(packageDir, 'lib/index.js')}?test=${Date.now()}`)
    expect(host.default).toBeTypeOf('function')
    expect(host.MarkdownStudioRuntime).toBeTypeOf('function')
  })

  it('registers an exact-id client factory that exports apply and inject', async () => {
    const code = await readFile(resolve(packageDir, 'lib/client.js'), 'utf8')
    let registration: { id: string; factory: (require: NodeRequire) => unknown } | undefined
    Object.assign(window, {
      __ModuleLoader__: {
        load(value: typeof registration) { registration = value },
      },
    })
    Function(code)()
    expect(registration?.id).toBe('@wall/dsh-markdown-studio')

    const require = createRequire(import.meta.url)
    const client = registration?.factory(require) as { apply?: unknown; inject?: unknown }
    expect(client.apply).toBeTypeOf('function')
    expect(client.inject).toEqual(['remote', 'slots', 'sidebarRightTabs', 'sidebarRight'])
  })

  it('emits all declared bundle faces without an alpha runtime reference', async () => {
    const files = ['index.js', 'client.js', 'typert.host.js', 'typert.remote-client.js']
    const contents = await Promise.all(files.map(file => readFile(resolve(packageDir, 'lib', file), 'utf8')))
    expect(contents.join('\n')).not.toContain('0.2.1-alpha.2')
    expect(await readFile(resolve(packageDir, 'cordis.patch.yml'), 'utf8')).toContain('id: markdown-studio')
  })
})
