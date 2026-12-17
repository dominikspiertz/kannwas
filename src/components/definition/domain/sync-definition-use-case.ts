import type { Store } from '../../../db'
import { adoptConfig } from './adopt-definition-use-case'
import { AdoptionState } from './adopt-definition-use-case.types'
import { readAgentFiles } from './agent-file-client'
import { readConfigFiles } from './config-file-client'
import { chooseConfigFile } from './config-file-service'
import { loadDefinition } from './load-definition-use-case'
import type { SyncDefinitionInput, SyncDefinitionResult } from './sync-definition-use-case.types'
import { readSystemPromptFiles } from './system-prompt-file-client'
import { createSystemPrompt } from './system-prompt-service'

const adoptProjectFiles = async (store: Store, { now, projectDir }: SyncDefinitionInput) => {
  const chosenConfigFile = chooseConfigFile(await readConfigFiles(projectDir))

  if (!('text' in chosenConfigFile)) {
    return { state: AdoptionState.ConfigRefused, unusableConfig: chosenConfigFile } as const
  }

  const agentFiles = await readAgentFiles(projectDir)
  const systemPrompt = createSystemPrompt(await readSystemPromptFiles(projectDir))

  const { path: configPath, text: configText } = chosenConfigFile

  return adoptConfig(store, { agentFiles, configPath, configText, now, systemPrompt })
}

/**
 * Reads the config, the agent files and the system prompt of the project as they are now and adopts
 * them when they make a new definition. A refusal, whatever its cause, leaves the definition
 * definition in place, so a bad edit never reaches a ticket; the answer says which definition that
 * is.
 */
export const syncDefinition = async (
  store: Store,
  input: SyncDefinitionInput
): Promise<SyncDefinitionResult> => {
  const adoption = await adoptProjectFiles(store, input)

  if (adoption.state === AdoptionState.Adopted || adoption.state === AdoptionState.Unchanged) {
    return { adoption, config: adoption.config, definition: adoption.definition }
  }

  const definition = loadDefinition(store)

  return definition ? { adoption, ...definition } : { adoption }
}
