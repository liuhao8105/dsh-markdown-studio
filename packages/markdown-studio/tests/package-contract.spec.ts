import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const packageRoot = join(import.meta.dirname, '..')

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
}

describe('installable bundle contract', () => {
  it('declares the same verified host versions for the engine and runtime peers', () => {
    const manifest = readJson(join(packageRoot, 'package.json')) as {
      name?: string
      version?: string
      engines?: { dsh?: string }
      peerDependencies?: Record<string, string>
    }

    expect(manifest.peerDependencies?.['@deepseek-ai/cordis']).toBe('~4.2.0')
    expect(manifest.name).toBe('@wall/dsh-markdown-studio')
    expect(manifest.version).toBe('0.3.0-rc.1.compat.1')
    const supportedHosts = '0.3.0-rc.1'
    expect(manifest.engines?.dsh).toBe(supportedHosts)

    const harnessPeers = Object.entries(manifest.peerDependencies ?? {})
      .filter(([name]) => name.startsWith('@deepseek-ai/dsh-'))
    expect(harnessPeers.length).toBeGreaterThan(0)
    expect(harnessPeers.every(([, version]) => version === supportedHosts)).toBe(true)
  })

  it('declares one isolated bundle row and no legacy alpha runtime', () => {
    const manifestText = readFileSync(join(packageRoot, 'package.json'), 'utf8')
    const patch = readFileSync(join(packageRoot, 'cordis.patch.yml'), 'utf8')

    expect(manifestText).not.toContain('0.2.1-alpha.2')
    expect(patch).not.toContain('0.2.1-alpha.2')
    expect(patch.match(/^\s+- id:/gmu)).toEqual(['    - id:'])
    expect(patch).toContain('id: markdown-studio')
    expect(patch).toContain("name: '@wall/dsh-markdown-studio'")
  })
})
