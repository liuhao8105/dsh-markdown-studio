import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  test: {
    include: ['packages/markdown-studio/tests/**/*.spec.ts', 'packages/markdown-studio/tests/**/*.spec.tsx'],
    environment: 'node',
    setupFiles: ['packages/markdown-studio/tests/setup.ts'],
    restoreMocks: true,
  },
})
