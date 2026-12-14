import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'
import { describe, expect, it } from 'vitest'

const packageRoot = join(import.meta.dirname, '..')

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
}

describe('installable bundle contract', () => {
  it('declares the same forward-compatible host range for the engine and runtime peers', () => {
    const manifest = readJson(join(packageRoot, 'package.json')) as {
      name?: string
      version?: string
      engines?: { dsh?: string }
      peerDependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }

    expect(manifest.peerDependencies?.['@deepseek-ai/cordis']).toBe('~4.2.0')
    expect(manifest.name).toBe('@wall/dsh-markdown-studio')
    expect(manifest.version).toBe('0.3.0-rc.2.compat.1')
    const supportedHosts = '^0.3.0-rc.2'
    expect(manifest.engines?.dsh).toBe(supportedHosts)

    const harnessPeers = Object.entries(manifest.peerDependencies ?? {})
      .filter(([name]) => name.startsWith('@deepseek-ai/dsh-'))
    expect(harnessPeers.length).toBeGreaterThan(0)
    expect(harnessPeers.every(([, version]) => version === supportedHosts)).toBe(true)

    const verifiedHost = manifest.devDependencies?.['@deepseek-ai/dsh-tools']
    expect(verifiedHost).toBe('0.3.0-rc.2')
    expect(semver.minVersion(supportedHosts)?.version).toBe(verifiedHost)
  })

  it('admits later 0.3 releases but not the next minor line', () => {
    const manifest = readJson(join(packageRoot, 'package.json')) as {
      engines?: { dsh?: string }
    }
    const supportedHosts = manifest.engines?.dsh
    expect(supportedHosts).toBeTruthy()
    const options = { includePrerelease: true }
    for (const version of ['0.3.0-rc.2', '0.3.0-rc.3', '0.3.0', '0.3.1-rc.1', '0.3.1', '0.3.99']) {
      expect(semver.satisfies(version, supportedHosts as string, options), version).toBe(true)
    }
    for (const version of ['0.3.0-rc.1', '0.4.0-rc.1', '0.4.0', '1.0.0']) {
      expect(semver.satisfies(version, supportedHosts as string, options), version).toBe(false)
    }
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
