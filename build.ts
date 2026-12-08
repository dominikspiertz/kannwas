import type { Build } from 'bun'
import { $, build, file, Glob } from 'bun'
import { cac } from 'cac'
import { prerelease, valid } from 'semver'
import { z } from 'zod'
import { CliExitCode } from './src/shared/errors'
import { Separator } from './src/shared/utils'

const buildLeftoversGlob = new Glob('*.bun-build')

// Every platform a release ships a binary for; cac hands over the words after `--` as a list
const buildOptionsSchema = z
  .strictObject(
    {
      '--': z.tuple([], { error: 'build.ts takes nothing after --' }),
      local: z.boolean({ error: '--local takes no value' }).default(false),
      target: z
        .enum(
          [
            'bun-darwin-arm64',
            'bun-darwin-x64',
            'bun-linux-arm64',
            'bun-linux-arm64-musl',
            'bun-linux-x64',
            'bun-linux-x64-musl',
            'bun-windows-arm64',
            'bun-windows-x64',
          ],
          {
            error: issue =>
              issue.code === 'invalid_value'
                ? `--target ${issue.input} is not one of ${issue.values.join(Separator.Comma)}`
                : undefined,
          }
        )
        .optional(),
      version: z.coerce
        .string()
        .refine(version => valid(version) === version && !prerelease(version), {
          error: ({ input }) => `--version ${input} is not a version of the form X.Y.Z`,
        })
        .optional(),
    },
    {
      error: issue =>
        issue.code === 'unrecognized_keys'
          ? `Unknown option ${issue.keys.map(key => `--${key}`).join(Separator.Comma)}`
          : undefined,
    }
  )
  .refine(({ local, target }) => !(local && target), {
    error: '--local and --target exclude each other',
  })

const createOutfile = (target: Build.CompileTarget) =>
  `./dist/kannwas-${target.replace('bun-', '')}`

// One named target, this machine, or every supported platform
const findCompilations = ({ local, target }: z.output<typeof buildOptionsSchema>) => {
  if (target) {
    return [{ outfile: createOutfile(target), target }]
  }

  return local
    ? [{ outfile: './dist/kannwas' }]
    : buildOptionsSchema.shape.target.unwrap().options.map(releaseTarget => ({
        outfile: createOutfile(releaseTarget),
        target: releaseTarget,
      }))
}

// The version given, or a development version that names the commit it was built from
const findVersion = async ({ version }: z.output<typeof buildOptionsSchema>) => {
  if (version) {
    return version
  }

  const { exitCode, stdout } = await $`git rev-parse --short HEAD`.nothrow().quiet()

  return exitCode === 0 ? `0.0.0-dev+${stdout.toString().trim()}` : '0.0.0-dev'
}

const buildBinaries = async (buildOptions: z.output<typeof buildOptionsSchema>) => {
  const version = await findVersion(buildOptions)

  // Delete leftover previous build
  await $`rm -rf ./dist`

  // Create a fresh build for every compilation
  for (const compile of findCompilations(buildOptions)) {
    await build({
      compile: { ...compile, assets: ['src/db/sqlite/migrations', 'src/assets'] },
      define: { 'Bun.env.KANNWAS_VERSION': JSON.stringify(version) },
      entrypoints: ['./src/main.ts'],
      minify: true,
    })
  }

  // Delete unused build artifacts
  for (const leftover of buildLeftoversGlob.scanSync({ dot: true })) {
    await file(leftover).delete()
  }
}

const { options } = cac('build')
  .option('--local', 'Build for this machine only')
  .option('--target <target>', 'Build for this one release target only')
  .option('--version <version>', 'Embed this version, X.Y.Z')
  .parse(Bun.argv)
const parseResult = buildOptionsSchema.safeParse(options)

if (parseResult.success) {
  await buildBinaries(parseResult.data)
} else {
  console.error(parseResult.error.issues.map(({ message }) => message).join(Separator.Semicolon))
  process.exitCode = CliExitCode.Failure
}
