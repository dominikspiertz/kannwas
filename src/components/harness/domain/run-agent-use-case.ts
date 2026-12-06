import { runAcpSession } from './acp-client'
import { requireHarness } from './require-harness-use-case'
import type { RunAgentInput } from './run-agent-use-case.types'

/**
 * Runs the agent of an agent file on its harness for its prompts in turn, and says how the
 * last turn ended.
 */
export const runAgent = async ({
  agent,
  harnesses,
  onEvent,
  projectDir,
  prompts,
  signal,
}: RunAgentInput) => {
  const { drivenExecutablePath, harness } = requireHarness({
    harnesses,
    harnessId: agent.harness,
    projectDir,
  })

  return await runAcpSession({
    agent,
    cwd: projectDir,
    drivenExecutablePath,
    harness,
    onEvent,
    prompts,
    signal,
  })
}
