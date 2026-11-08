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
      const { issues } = parseAgentFileResult

      invalidAgents.push({ fileName, issues, problem: AgentProblem.Invalid })
    }
  }

  return { agentFilesById, invalidAgents }
}

const findAgentProblem = (
  agent: string,
  matchingFiles: ReadableAgentFile[]
): FindAgentProblemResult => {
  if (matchingFiles.length === 0) {
    return { agent, problem: AgentProblem.Missing }
  }

  if (matchingFiles.length > 1) {
    const fileNames = matchingFiles.map(({ fileName }) => fileName)

    return { agent, fileNames, problem: AgentProblem.Duplicate }
  }

  return undefined
}

/**
 * Pairs each agent a stage names with the one file that holds it. Only those files make the
 * definition: a file no stage names cannot change an outcome, so it is left out. A file that
 * cannot be read has no id, so when an agent cannot be resolved, every unreadable file is reported
 * too: one of them may be it.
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
    ({ agent, matchingFiles }) => findAgentProblem(agent, matchingFiles) ?? []
  )

  if (problems.length > 0) {
    return { problems: [...problems, ...invalidAgents], state: ResolveAgentFilesState.Unresolved }
  }

  // No problem is left, so every agent has exactly one matching file.
  const namedFiles = agentMatches
    .flatMap(({ matchingFiles }) => matchingFiles)
    .map(({ fileName, text }) => [fileName, text])

  return { agentFiles: Object.fromEntries(namedFiles), state: ResolveAgentFilesState.Resolved }
}
