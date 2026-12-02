import { AgentFileState } from './agent.types'
import { readAgentFiles } from './agent-file-client'
import { ConfigState } from './config.types'
import type { InspectAgentsResult } from './inspect-agents-use-case.types'
import { AgentsState } from './inspect-agents-use-case.types'
import { inspectConfig } from './load-config-use-case'
import { parseAgentFile } from './parse-agent-service'
import { resolveAgentFiles } from './resolve-agent-service'
import { ResolveAgentFilesState } from './resolve-agent-service.types'

/**
 * Whether every agent a stage names has one valid file, and who the agents are when it does. It
 * only reads the files of the project, so it answers with no store and no daemon.
 */
export const inspectAgents = async (projectDir: string): Promise<InspectAgentsResult> => {
  const inspectConfigResult = await inspectConfig(projectDir)

  if (inspectConfigResult.state !== ConfigState.Loaded) {
    return { state: AgentsState.ConfigUnusable }
  }

  const agentFiles = await readAgentFiles(projectDir)
  const resolveResult = resolveAgentFiles(inspectConfigResult.config.stages, agentFiles)

  if (resolveResult.state === ResolveAgentFilesState.Unresolved) {
    return { problems: resolveResult.problems, state: AgentsState.Unresolved }
  }

  const agents = Object.values(resolveResult.agentFiles).flatMap(text => {
    const parseResult = parseAgentFile(text)

    return parseResult.state === AgentFileState.Loaded ? [parseResult.agent] : []
  })

  return { agents, state: AgentsState.Resolved }
}
