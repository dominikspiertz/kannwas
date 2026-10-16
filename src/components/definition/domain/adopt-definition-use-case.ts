import type { Store } from '../../../db'
import { adoptDefinition, findCurrentDefinition } from '../data-access'
import type { AdoptConfigInput, AdoptConfigResult } from './adopt-definition-use-case.types'
import { AdoptionState } from './adopt-definition-use-case.types'
import { ConfigState } from './config.types'
import { hashDefinition } from './hash-service'
import { parseConfig } from './parse-config-service'

export const adoptConfig = (
  store: Store,
  { agentFiles, configText, now }: AdoptConfigInput
): AdoptConfigResult => {
  const parseResult = parseConfig(configText)

  if (parseResult.state !== ConfigState.Loaded) {
    return { parseResult, state: AdoptionState.Refused }
  }

  const hash = hashDefinition({ agentFiles, config: parseResult.config })
  const currentDefinition = findCurrentDefinition(store)

  if (currentDefinition?.hash === hash) {
    return { definition: currentDefinition, state: AdoptionState.Unchanged }
  }

  const definition = adoptDefinition(store, {
    adoptedAt: now,
    agentFiles: JSON.stringify(agentFiles),
    configFile: configText,
    firstSeenAt: now,
    hash,
  })

  return { definition, state: AdoptionState.Adopted }
}
