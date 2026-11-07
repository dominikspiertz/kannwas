import { AgentRunError } from './agent.errors'
import type { AgentProvider } from './agent.types'
import { AgentRunProblem } from './agent.types'
import { findProviderById, providers } from './registry-service'

/**
 * The harness an agent file names, once its program is known to be installed.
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

  const missingProgram = [provider.command, ...(provider.neededPrograms ?? [])].find(
    program => !Bun.which(program)
  )

  if (missingProgram) {
    throw new AgentRunError({
      command: missingProgram,
      problem: AgentRunProblem.ProviderUnavailable,
      provider: provider.id,
    })
  }

  return provider
}
