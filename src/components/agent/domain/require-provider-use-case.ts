import { AgentRunError } from './agent.errors'
import type { AgentProvider } from './agent.types'
import { AgentRunProblem } from './agent.types'
import { findMissingExecutable } from './executable-client'
import { findProviderById, providers } from './registry-service'

/**
 * The harness an agent file names, once its executable is known to be installed.
 */
export const requireProvider = (id: AgentProvider['id']): AgentProvider => {
  const provider = findProviderById(id)

  if (!provider) {
    throw new AgentRunError({
      known: providers.map(({ id: knownId }) => knownId),
      problem: AgentRunProblem.UnknownProvider,
      provider: id,
    })
  }

  const missingExecutable = findMissingExecutable(provider)

  if (missingExecutable) {
    throw new AgentRunError({
      command: missingExecutable,
      problem: AgentRunProblem.ProviderUnavailable,
      provider: provider.id,
    })
  }

  return provider
}
