import { AgentFileState } from './agent.types'
import type { ResolvedConfig } from './config-schema.types'
import { parseAgentFile } from './parse-agent-service'
import type { FindStageAgentResult, StageAgentDefinition } from './stage-agent-service.types'
import { StageAgentState } from './stage-agent-service.types'

const findAgentFile = (agentFiles: StageAgentDefinition['agentFiles'], agentId: string) => {
  for (const text of Object.values(agentFiles)) {
    const parseAgentFileResult = parseAgentFile(text)

    if (
      parseAgentFileResult.state === AgentFileState.Loaded &&
      parseAgentFileResult.agent.id === agentId
    ) {
      return parseAgentFileResult
    }
  }
}

export const hasStageAgent = ({ stages }: Pick<ResolvedConfig, 'stages'>, stageId: string) =>
  stages.some(({ agent, id }) => !!agent && id === stageId)

/**
 * The agent that runs in a stage of an adopted definition, with the text of its agent file. A
 * definition holds only files that were valid when it was adopted, so a file that cannot be read
 * now is a file that is not there.
 */
export const findStageAgent = (
  { agentFiles, config, projectPrompt, systemPrompt }: StageAgentDefinition,
  stageId: string
): FindStageAgentResult => {
  const stage = config.stages.find(({ id }) => id === stageId)

  if (!stage) {
    return { state: StageAgentState.StageUnknown }
  }

  if (!stage.agent) {
    return { state: StageAgentState.StageHasNoAgent }
  }

  const agentFile = findAgentFile(agentFiles, stage.agent)

  if (!agentFile) {
    return { agentId: stage.agent, state: StageAgentState.AgentFileMissing }
  }

  return {
    agent: agentFile.agent,
    agentPrompt: agentFile.agentPrompt,
    projectPrompt,
    state: StageAgentState.Found,
    systemPrompt,
  }
}
