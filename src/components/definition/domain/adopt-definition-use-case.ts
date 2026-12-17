import type { Store } from '../../../db'
import { adoptDefinition, findCurrentDefinition } from '../data-access'
import type { AdoptConfigInput, AdoptConfigResult } from './adopt-definition-use-case.types'
import { AdoptionState } from './adopt-definition-use-case.types'
import { ConfigState } from './config.types'
import { hashDefinition } from './hash-service'
import { parseConfigFile } from './parse-config-service'
import { resolveAgentFiles } from './resolve-agent-service'
import { ResolveAgentFilesState } from './resolve-agent-service.types'

export const adoptConfig = (
  store: Store,
  { configPath, configText, now, agentFiles, projectPrompt, systemPrompt }: AdoptConfigInput
): AdoptConfigResult => {
  const parseConfigResult = parseConfigFile({ path: configPath, text: configText })

  if (parseConfigResult.state !== ConfigState.Loaded) {
    return { state: AdoptionState.ConfigRefused, unusableConfig: parseConfigResult }
  }

  const resolveAgentFilesResult = resolveAgentFiles(parseConfigResult.config, agentFiles)

  if (resolveAgentFilesResult.state !== ResolveAgentFilesState.Resolved) {
    return { problems: resolveAgentFilesResult.problems, state: AdoptionState.AgentsRefused }
  }

  const { agentFiles: adoptedAgentFiles } = resolveAgentFilesResult
  const hash = hashDefinition({
    agentFiles: adoptedAgentFiles,
    config: parseConfigResult.config,
    projectPrompt,
    systemPrompt,
  })
  const currentDefinition = findCurrentDefinition(store)

  if (currentDefinition?.hash === hash) {
    return {
      config: parseConfigResult.config,
      definition: currentDefinition,
      state: AdoptionState.Unchanged,
    }
  }

  const definition = adoptDefinition(store, {
    adoptedAt: now,
    agentFiles: adoptedAgentFiles,
    configFile: configText,
    firstSeenAt: now,
    hash,
    projectPrompt,
    systemPrompt,
  })

  return { config: parseConfigResult.config, definition, state: AdoptionState.Adopted }
}
