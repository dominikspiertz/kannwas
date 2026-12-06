import { AgentRunError } from './agent.errors'
import type { Harness } from './agent.types'
import { AgentRunProblem } from './agent.types'
import { findMissingExecutable } from './executable-client'
import { findHarnessById, harnesses } from './registry-service'

/**
 * The harness an agent file names, once its executable is known to be installed.
 */
export const requireHarness = (id: Harness['id']): Harness => {
  const harness = findHarnessById(id)

  if (!harness) {
    throw new AgentRunError({
      harnessId: id,
      known: harnesses.map(({ id: knownId }) => knownId),
      problem: AgentRunProblem.UnknownHarness,
    })
  }

  const missingExecutable = findMissingExecutable(harness)

  if (missingExecutable) {
    throw new AgentRunError({
      command: missingExecutable,
      harnessId: harness.id,
      problem: AgentRunProblem.HarnessUnavailable,
    })
  }

  return harness
}
