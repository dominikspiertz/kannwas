import { convertDurationToMs } from '../../../shared/utils'
import { runAcpSession } from './acp-client'
import { requireProvider } from './require-provider-use-case'
import type { RunAgentInput } from './run-agent-use-case.types'

/**
 * Runs the agent of an agent file on its harness for one prompt, and says how the turn ended.
 */
export const runAgent = async ({ agent, onEvent, projectDir, prompt, signal }: RunAgentInput) => {
  const provider = requireProvider(agent.provider)

  const timeout = agent.timeout ? convertDurationToMs(agent.timeout) : undefined
  const stopSignals = timeout ? [signal, AbortSignal.timeout(timeout)] : [signal]

  return await runAcpSession({
    agent,
    cwd: projectDir,
    onEvent,
    prompt,
    provider,
    signal: AbortSignal.any(stopSignals),
  })
}
