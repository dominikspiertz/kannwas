import type { Store } from '../../../db'
import { findCurrentDefinition } from '../data-access'
import { ConfigState } from './config.types'
import { parseConfig } from './parse-config-service'
import type { LoadedDefinition } from './sync-definition-use-case.types'

/**
 * The definition the pipeline runs on, with its config parsed. It is missing when nothing was
 * adopted yet or when the stored config is one this version cannot read.
 */
export const loadDefinition = (store: Store): LoadedDefinition | undefined => {
  const definition = findCurrentDefinition(store)

  if (!definition) {
    return undefined
  }

  const parseConfigResult = parseConfig(definition.configFile)

  return parseConfigResult.state === ConfigState.Loaded
    ? { config: parseConfigResult.config, definition }
    : undefined
}
