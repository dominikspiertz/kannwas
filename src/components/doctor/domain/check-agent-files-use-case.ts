import { inspectAgents } from '../../definition'
import { describeAgentFiles } from './describe-agent-files-service'
import type { CheckInput } from './doctor.types'

export const checkAgentFiles = async ({ projectDir }: CheckInput) => {
  const inspectAgentsResult = await inspectAgents(projectDir)

  return describeAgentFiles(inspectAgentsResult)
}
