import { convertToError } from '../../../shared/utils'
import type { RanTool, RunToolInput, RunToolResult } from './tool-client.types'

const defaultTimeoutMs = 30_000
const versionTimeoutMs = 10_000

const spawnTool = async ({
  args,
  executable,
  projectDir,
  timeoutMs = defaultTimeoutMs,
}: RunToolInput): Promise<RanTool> => {
  const toolProcess = Bun.spawn([executable, ...args], {
    cwd: projectDir,
    stderr: 'pipe',
    stdout: 'pipe',
    timeout: timeoutMs,
  })

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(toolProcess.stdout).text(),
    new Response(toolProcess.stderr).text(),
    toolProcess.exited,
  ])

  return { exitCode, hasRun: true, stderr, stdout }
}

/**
 * Runs the executable and returns what it printed. An executable that cannot start is a result, not a throw.
 */
export const runTool = async (input: RunToolInput): Promise<RunToolResult> => {
  try {
    return await spawnTool(input)
  } catch (error) {
    return { hasRun: false, message: convertToError(error).message }
  }
}

export const runToolVersion = async (path: string): Promise<RunToolResult> =>
  await runTool({ args: ['--version'], executable: path, timeoutMs: versionTimeoutMs })
