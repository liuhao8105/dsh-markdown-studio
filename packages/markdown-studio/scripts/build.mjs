import { mkdir } from 'node:fs/promises'

await mkdir(new URL('../lib/', import.meta.url), { recursive: true })
throw new Error('Build is implemented after the runtime behavior is covered by tests.')
