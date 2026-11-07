import { systemFileName } from '../../../shared/utils'
import { AgentFileState } from './agent.types'
import { ConfigState } from './config.types'
import { parseAgentFile } from './parse-agent-service'
import { parseConfig } from './parse-config-service'
import type { FindStageAgentResult, StageAgentDefinition } from './stage-agent-service.types'
import { StageAgentState } from './stage-agent-service.types'

/**
 * The agent that runs in a stage of an adopted definition, with the text of its agent file and the
 * config it was adopted with. A definition holds only files that were valid when it was adopted,
 * so a file that cannot be read now is a file that is not there.
 */
export const findStageAgent = (
  { agentFiles, configFile }: StageAgentDefinition,
  stageId: string
): FindStageAgentResult => {
  const parseConfigResult = parseConfig(configFile)

  if (parseConfigResult.state !== ConfigState.Loaded) {
    return { state: StageAgentState.ConfigUnreadable }
  }

  const { config } = parseConfigResult
  const stage = config.stages.find(({ id }) => id === stageId)

  if (!stage) {
    return { state: StageAgentState.StageUnknown }
  }

  if (!stage.agent) {
    return { state: StageAgentState.StageHasNoAgent }
  }

  const agentFile = Object.values(agentFiles)
    .map(parseAgentFile)
    .find(
      parseAgentFileResult =>
        parseAgentFileResult.state === AgentFileState.Loaded &&
        parseAgentFileResult.agent.id === stage.agent
    )

  if (agentFile?.state !== AgentFileState.Loaded) {
    return { agentId: stage.agent, state: StageAgentState.AgentFileMissing }
  }

  return {
    agent: agentFile.agent,
    agentPrompt: agentFile.agentPrompt,
    config,
    state: StageAgentState.Found,
    systemPrompt: agentFiles[systemFileName],
  }
}
