import type { Build } from 'bun'
import { $, build, env, file, Glob } from 'bun'

const buildLeftoversGlob = new Glob('*.bun-build')
const releaseTargets: Build.CompileTarget[] = [
  'bun-darwin-arm64',
  'bun-darwin-x64',
  'bun-linux-arm64',
  'bun-linux-arm64-musl',
  'bun-linux-x64',
  'bun-linux-x64-musl',
  'bun-windows-arm64',
  'bun-windows-x64',
]

// The current platform in development, every supported one otherwise
const compilations =
  env.NODE_ENV === 'development'
    ? [{ outfile: './dist/kannwas' }]
    : releaseTargets.map(target => ({
        outfile: `./dist/kannwas-${target.replace('bun-', '')}`,
        target,
      }))

// Delete leftover previous build
await $`rm -rf ./dist`

// Create a fresh build for every compilation
for (const compile of compilations) {
  await build({
    compile: { ...compile, assets: ['src/db/sqlite/migrations', 'src/assets'] },
    entrypoints: ['./src/main.ts'],
    minify: true,
    sourcemap: 'linked',
  })
}

// Delete unused build artifacts
for (const leftover of buildLeftoversGlob.scanSync({ dot: true })) {
  await file(leftover).delete()
}
