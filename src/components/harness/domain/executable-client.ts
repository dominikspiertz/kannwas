import type { FindExecutablesInput, FindExecutablesResult } from './executable-client.types'
import { ExecutableState } from './executable-client.types'

/**
 * Finds the executables of a harness and stops at the first that is missing: its command on the
 * PATH, then the executable it drives, where options.binary points or on the PATH.
 */
export const findExecutables = ({
  harness: { command, drivenExecutable },
  options,
  projectDir,
}: FindExecutablesInput): FindExecutablesResult => {
  if (!Bun.which(command)) {
    return { executable: command, state: ExecutableState.CommandMissing }
  }

  if (!drivenExecutable) {
    return { state: ExecutableState.Found }
  }

  const binary = options?.binary
  const drivenExecutablePath = Bun.which(binary ?? drivenExecutable, { cwd: projectDir })

  if (!drivenExecutablePath) {
    return {
      ...(binary && { binary }),
      executable: drivenExecutable,
      state: ExecutableState.DrivenExecutableMissing,
    }
  }

  return { drivenExecutablePath, state: ExecutableState.Found }
}
