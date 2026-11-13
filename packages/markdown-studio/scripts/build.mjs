import { rm } from 'node:fs/promises'
import { build } from 'esbuild'

const packageDir = new URL('../', import.meta.url)
const outdir = new URL('../lib/', import.meta.url)

await rm(outdir, { recursive: true, force: true })

await build({
  absWorkingDir: packageDir.pathname,
  entryPoints: {
    index: 'src/index.ts',
    'typert.host': 'src/typert-host.ts',
    'typert.remote-client': 'src/remote-client.ts',
  },
  outdir: outdir.pathname,
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  legalComments: 'eof',
  logLevel: 'info',
})

await build({
  absWorkingDir: packageDir.pathname,
  entryPoints: { client: 'src/client/index.tsx' },
  outdir: outdir.pathname,
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'chrome120',
  external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  banner: {
    js: 'window.__ModuleLoader__.load({id:"@wall/dsh-markdown-studio",factory:(require)=>{var module={exports:{}};var exports=module.exports;',
  },
  footer: { js: 'return module.exports;}});' },
  sourcemap: true,
  legalComments: 'eof',
  logLevel: 'info',
})
