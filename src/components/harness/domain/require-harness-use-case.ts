import { findExecutables } from './executable-client'
import { ExecutableState } from './executable-client.types'
import { HarnessUnavailableError } from './harness.errors'
import { HarnessProblem } from './harness.types'
import { findHarnessById, harnesses as knownHarnesses } from './registry-service'
import type { RequireHarnessInput, RequireHarnessResult } from './require-harness-use-case.types'

/**
 * The harness an agent file names, once the config lists it and its executables are found, with
 * the path of the executable the harness drives.
 */
export const requireHarness = ({
  harnessId,
  harnesses,
  projectDir,
}: RequireHarnessInput): RequireHarnessResult => {
  const harness = findHarnessById(harnessId)

  if (!harness) {
    throw new HarnessUnavailableError({
      harnessId,
      known: knownHarnesses.map(({ id }) => id),
      problem: HarnessProblem.Unknown,
    })
  }

  const harnessInConfig = harnesses.find(({ id }) => id === harnessId)

  if (!harnessInConfig) {
    throw new HarnessUnavailableError({ harnessId, problem: HarnessProblem.Unlisted })
  }

  const { options } = harnessInConfig
  const findExecutablesResult = findExecutables({ harness, options, projectDir })

  if (findExecutablesResult.state !== ExecutableState.Found) {
    const { state, ...missingExecutable } = findExecutablesResult

    throw new HarnessUnavailableError({
      ...missingExecutable,
      harnessId,
      problem: HarnessProblem.ExecutableMissing,
    })
  }

  return { drivenExecutablePath: findExecutablesResult.drivenExecutablePath, harness }
}
