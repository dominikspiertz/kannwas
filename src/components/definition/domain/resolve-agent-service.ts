import { AgentFileState } from './agent.types'
import type { ReadableAgentFile } from './agent-file-client.types'
import type { ResolvedConfig } from './config-schema.types'
import { parseAgentFile } from './parse-agent-service'
import type {
  FindAgentProblemResult,
  InvalidAgent,
  ParsedAgentFile,
  ResolveAgentFilesResult,
} from './resolve-agent-service.types'
import { AgentProblem, ResolveAgentFilesState } from './resolve-agent-service.types'

const parseAgentFiles = (agentFiles: ReadableAgentFile[]) => {
  const agentFilesById = new Map<string, ParsedAgentFile[]>()
  const invalidAgents: InvalidAgent[] = []

  for (const agentFile of agentFiles) {
    const parseAgentFileResult = parseAgentFile(agentFile.text)

    if (parseAgentFileResult.state === AgentFileState.Loaded) {
      const { agent } = parseAgentFileResult
      const parsedAgentFile = { ...agentFile, agent }

      agentFilesById.set(agent.id, [...(agentFilesById.get(agent.id) ?? []), parsedAgentFile])
    } else {
      const { fileName } = agentFile
      const { id: agent, issues } = parseAgentFileResult

      invalidAgents.push({
        ...(agent && { agent }),
        fileName,
        issues,
        problem: AgentProblem.Invalid,
      })
    }
  }

  return { agentFilesById, invalidAgents }
}

const findAgentProblem = (
  agent: string,
  validFilesWithAgentId: ParsedAgentFile[],
  invalidAgents: InvalidAgent[],
  listedHarnessIds: Set<ParsedAgentFile['agent']['harness']>
): FindAgentProblemResult => {
  // An invalid file that names the agent counts as its file, so it is never also reported missing.
  const invalidFiles = invalidAgents.filter(({ agent: invalidAgent }) => invalidAgent === agent)
  const fileNames = [...validFilesWithAgentId, ...invalidFiles].map(({ fileName }) => fileName)

  if (fileNames.length > 1) {
    return { agent, fileNames, problem: AgentProblem.Duplicate }
  }

  if (fileNames.length === 0) {
    return { agent, problem: AgentProblem.Missing }
  }

  // One file is left, and it holds the agent unless it is the invalid one.
  const [validFileWithAgentId] = validFilesWithAgentId

  if (validFileWithAgentId && !listedHarnessIds.has(validFileWithAgentId.agent.harness)) {
    return {
      agent,
      harness: validFileWithAgentId.agent.harness,
      problem: AgentProblem.UnlistedHarness,
    }
  }

  return undefined
}

/**
 * Pairs each agent a stage names with the one file that holds it. Only those files make the
 * definition: a file no stage names cannot change an outcome, so it is left out. When an agent
 * cannot be resolved, every invalid file is reported too, and an agent that an invalid file names
 * is not also reported as missing. An invalid file with the id of another file makes a duplicate.
 * An agent must run on a harness the config lists under harnesses.
 */
export const resolveAgentFiles = (
  { harnesses, stages }: Pick<ResolvedConfig, 'harnesses' | 'stages'>,
  agentFiles: ReadableAgentFile[]
): ResolveAgentFilesResult => {
  const { agentFilesById, invalidAgents } = parseAgentFiles(agentFiles)
  const listedHarnessIds = new Set(harnesses.map(({ id }) => id))
  const agents = new Set(stages.flatMap(({ agent }) => (agent ? [agent] : [])))
  const agentsWithFiles = [...agents].map(agent => ({
    agent,
    validFilesWithAgentId: agentFilesById.get(agent) ?? [],
  }))

  const problems = agentsWithFiles.flatMap(
    ({ agent, validFilesWithAgentId }) =>
      findAgentProblem(agent, validFilesWithAgentId, invalidAgents, listedHarnessIds) ?? []
  )
  const hasEveryAgentOneFile = agentsWithFiles.every(
    ({ validFilesWithAgentId }) => validFilesWithAgentId.length === 1
  )

  if (problems.length > 0 || !hasEveryAgentOneFile) {
    return { problems: [...problems, ...invalidAgents], state: ResolveAgentFilesState.Unresolved }
  }

  // Every agent has exactly one valid file with its id.
  const stageAgentFiles = agentsWithFiles
    .flatMap(({ validFilesWithAgentId }) => validFilesWithAgentId)
    .map(({ fileName, text }) => [fileName, text])

  return { agentFiles: Object.fromEntries(stageAgentFiles), state: ResolveAgentFilesState.Resolved }
}
