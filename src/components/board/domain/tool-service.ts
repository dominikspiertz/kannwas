import { gte, valid } from 'semver'
import { z } from 'zod'
import type { BoardTool } from './board.types'
import type { InspectBoardToolResult } from './inspect-board-tool-use-case.types'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import type { RanToolVersion } from './tool-client.types'

const toolVersionSchema = z.string().transform((text, context) => {
  const version = valid(text)

  if (!version) {
    context.issues.push({ code: 'custom', input: text, message: 'is not a version number' })

    return z.NEVER
  }

  return version
})

export const parseToolVersion = (output: string) => toolVersionSchema.safeParse(output)

export const isVersionAtLeast = (version: string, minimumVersion: string) =>
  gte(version, minimumVersion)

export const judgeVersionRun = (
  { minimumVersion }: BoardTool,
  path: string,
  { exitCode, stderr, stdout }: RanToolVersion
): InspectBoardToolResult => {
  if (exitCode !== 0) {
    const reason = stderr || 'no output'

    return {
      message: `"--version" exited with code ${exitCode}: ${reason}`,
      state: BoardToolState.Broken,
    }
  }

  const { data: version, success: isVersionReadable } = parseToolVersion(stdout)

  if (!isVersionReadable) {
    return {
      message: `"--version" printed "${stdout}" instead of a version number`,
      state: BoardToolState.Broken,
    }
  }

  if (!isVersionAtLeast(version, minimumVersion)) {
    return { state: BoardToolState.TooOld, version }
  }

  return { path, state: BoardToolState.Ready, version }
}
