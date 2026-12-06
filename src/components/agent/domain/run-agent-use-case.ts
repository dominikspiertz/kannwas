import { convertDurationToMs } from '../../../shared/utils'
import { runAcpSession } from './acp-client'
import { requireHarness } from './require-harness-use-case'
import type { RunAgentInput } from './run-agent-use-case.types'

/**
 * Runs the agent of an agent file on its harness for its prompts in turn, and says how the
 * last turn ended.
 */
export const runAgent = async ({ agent, onEvent, projectDir, prompts, signal }: RunAgentInput) => {
  const harness = requireHarness(agent.harness)

  const timeout = agent.timeout ? convertDurationToMs(agent.timeout) : undefined
  const stopSignals = timeout ? [signal, AbortSignal.timeout(timeout)] : [signal]

  return await runAcpSession({
    agent,
    cwd: projectDir,
    harness,
    onEvent,
    prompts,
    signal: AbortSignal.any(stopSignals),
  })
}
