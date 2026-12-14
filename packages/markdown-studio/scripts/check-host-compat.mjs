import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import semver from 'semver'

const packageDir = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'))
const manifestVersion = manifest.devDependencies?.['@deepseek-ai/dsh-tools']
const supported = manifest.engines?.dsh

if (typeof supported !== 'string' || typeof manifestVersion !== 'string') {
  console.error('package.json must declare engines.dsh and devDependencies["@deepseek-ai/dsh-tools"]')
  process.exit(1)
}

// DSH evaluates prerelease versions with semver's includePrerelease option.
const options = { includePrerelease: true }
const requested = process.argv[2] ?? manifestVersion

if (semver.valid(requested) === null) {
  console.error(`Not a semantic version: ${requested}`)
  process.exit(1)
}

if (!semver.satisfies(requested, supported, options)) {
  console.error(`DSH ${requested} is not accepted by engines.dsh ${supported}.`)
  console.error('Read the installed upgrade guides, validate this plugin against the target host, then update engines.dsh.')
  process.exit(1)
}

console.log(`engines.dsh ${supported} accepts DSH ${requested}.`)
console.log(`Validated SDK lower bound: ${manifestVersion}`)
