import { AgentFileState } from './agent.types'
import type { ReadableAgentFile } from './agent-file-client.types'
import type { ResolvedConfig } from './config-schema.types'
import { parseAgentFile } from './parse-agent-service'
import type {
  FindAgentProblemResult,
  InvalidAgent,
  ResolveAgentFilesResult,
} from './resolve-agent-service.types'
import { AgentProblem, ResolveAgentFilesState } from './resolve-agent-service.types'

const parseAgentFiles = (agentFiles: ReadableAgentFile[]) => {
  const agentFilesById = new Map<string, ReadableAgentFile[]>()
  const invalidAgents: InvalidAgent[] = []

  for (const agentFile of agentFiles) {
    const parseAgentFileResult = parseAgentFile(agentFile.text)

    if (parseAgentFileResult.state === AgentFileState.Loaded) {
      const { id } = parseAgentFileResult.agent

      agentFilesById.set(id, [...(agentFilesById.get(id) ?? []), agentFile])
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
  matchingFiles: ReadableAgentFile[],
  invalidAgents: InvalidAgent[]
): FindAgentProblemResult => {
  // An invalid file that names the agent counts as its file, so it is never also reported missing.
  const invalidFiles = invalidAgents.filter(({ agent: invalidAgent }) => invalidAgent === agent)
  const fileNames = [...matchingFiles, ...invalidFiles].map(({ fileName }) => fileName)

  if (fileNames.length > 1) {
    return { agent, fileNames, problem: AgentProblem.Duplicate }
  }

  if (fileNames.length === 0) {
    return { agent, problem: AgentProblem.Missing }
  }

  return undefined
}

/**
 * Pairs each agent a stage names with the one file that holds it. Only those files make the
 * definition: a file no stage names cannot change an outcome, so it is left out. When an agent
 * cannot be resolved, every invalid file is reported too, and an agent that an invalid file names
 * is not also reported as missing. An invalid file with the id of another file makes a duplicate.
 */
export const resolveAgentFiles = (
  stages: ResolvedConfig['stages'],
  agentFiles: ReadableAgentFile[]
): ResolveAgentFilesResult => {
  const { agentFilesById, invalidAgents } = parseAgentFiles(agentFiles)
  const agents = new Set(stages.flatMap(({ agent }) => (agent ? [agent] : [])))
  const agentMatches = [...agents].map(agent => ({
    agent,
    matchingFiles: agentFilesById.get(agent) ?? [],
  }))

  const problems = agentMatches.flatMap(
    ({ agent, matchingFiles }) => findAgentProblem(agent, matchingFiles, invalidAgents) ?? []
  )
  const isEveryAgentMatched = agentMatches.every(({ matchingFiles }) => matchingFiles.length === 1)

  if (problems.length > 0 || !isEveryAgentMatched) {
    return { problems: [...problems, ...invalidAgents], state: ResolveAgentFilesState.Unresolved }
  }

  // Every agent has exactly one matching file.
  const namedFiles = agentMatches
    .flatMap(({ matchingFiles }) => matchingFiles)
    .map(({ fileName, text }) => [fileName, text])

  return { agentFiles: Object.fromEntries(namedFiles), state: ResolveAgentFilesState.Resolved }
}
