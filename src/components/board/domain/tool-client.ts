import { convertToError } from '../../../shared/utils'
import type { RanToolVersion, ToolVersionRun } from './tool-client.types'

const versionTimeoutMs = 10_000

const spawnToolVersion = async (path: string): Promise<RanToolVersion> => {
  const versionProcess = Bun.spawn([path, '--version'], {
    stderr: 'pipe',
    stdout: 'pipe',
    timeout: versionTimeoutMs,
  })

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(versionProcess.stdout).text(),
    new Response(versionProcess.stderr).text(),
    versionProcess.exited,
  ])

  return { exitCode, hasRun: true, stderr, stdout }
}

export const runToolVersion = async (path: string): Promise<ToolVersionRun> => {
  try {
    return await spawnToolVersion(path)
  } catch (error) {
    return { hasRun: false, message: convertToError(error).message }
  }
}
