import type { Store } from '../../../db'
import { adoptDefinition, findCurrentDefinition } from '../data-access'
import type { AdoptConfigInput, AdoptConfigResult } from './adopt-definition-use-case.types'
import { AdoptionState } from './adopt-definition-use-case.types'
import { ConfigState } from './config.types'
import { hashDefinition } from './hash-service'
import { parseConfig } from './parse-config-service'
import { resolveAgentFiles } from './resolve-agent-service'
import { ResolveAgentFilesState } from './resolve-agent-service.types'

export const adoptConfig = (
  store: Store,
  { configText, now, agentFiles }: AdoptConfigInput
): AdoptConfigResult => {
  const parseResult = parseConfig(configText)

  if (parseResult.state !== ConfigState.Loaded) {
    return { parseResult, state: AdoptionState.Refused }
  }

  const resolveResult = resolveAgentFiles(parseResult.config.stages, agentFiles)

  if (resolveResult.state !== ResolveAgentFilesState.Resolved) {
    return { problems: resolveResult.problems, state: AdoptionState.AgentsRefused }
  }

  const { agentFiles: adoptedAgentFiles } = resolveResult
  const hash = hashDefinition({ agentFiles: adoptedAgentFiles, config: parseResult.config })
  const currentDefinition = findCurrentDefinition(store)

  if (currentDefinition?.hash === hash) {
    return { definition: currentDefinition, state: AdoptionState.Unchanged }
  }

  const definition = adoptDefinition(store, {
    adoptedAt: now,
    agentFiles: JSON.stringify(adoptedAgentFiles),
    configFile: configText,
    firstSeenAt: now,
    hash,
  })

  return { definition, state: AdoptionState.Adopted }
}
