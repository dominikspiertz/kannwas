import { findMissingExecutable } from './executable-client'
import { HarnessUnavailableError } from './harness.errors'
import type { Harness } from './harness.types'
import { HarnessProblem } from './harness.types'
import { findHarnessById, harnesses } from './registry-service'

/**
 * The harness an agent file names, once its executable is known to be installed.
 */
export const requireHarness = (id: Harness['id']): Harness => {
  const harness = findHarnessById(id)

  if (!harness) {
    throw new HarnessUnavailableError({
      harnessId: id,
      known: harnesses.map(({ id: knownId }) => knownId),
      problem: HarnessProblem.Unknown,
    })
  }

  const missingExecutable = findMissingExecutable(harness)

  if (missingExecutable) {
    throw new HarnessUnavailableError({
      command: missingExecutable,
      harnessId: harness.id,
      problem: HarnessProblem.ExecutableMissing,
    })
  }

  return harness
}
