import { z } from 'zod'
import { yamlTextSchema } from '../../../shared/utils'
import type { ConfigIssue, InvalidConfig, ParseConfigResult } from './config.types'
import { ConfigState } from './config.types'
import type { ReadableConfigFile } from './config-file-client.types'
import { configSchema, configVersion } from './config-schema'
import type { ParseConfigFileInput } from './parse-config-service.types'

const mappingSchema = z.record(z.string(), z.unknown())
const futureSchema = z.looseObject({ version: z.int().gt(configVersion) })

/**
 * Parses a config text, and names the file it was read from in an invalid result: a config text
 * that was not read from a file has no path.
 */
export const parseConfigFile = ({ path, text }: ParseConfigFileInput): ParseConfigResult => {
  const createInvalidConfig = (issues: ConfigIssue[]): InvalidConfig => ({
    ...(path ? { path } : {}),
    issues,
    state: ConfigState.Invalid,
  })

  const {
    data: document,
    error: yamlError,
    success: isYamlReadable,
  } = yamlTextSchema.safeParse(text)

  if (!isYamlReadable) {
    return createInvalidConfig(yamlError.issues.map(({ message }) => ({ message, path: '' })))
  }

  if (document === null) {
    return { state: ConfigState.Empty }
  }

  const { success: isKeyValueMap } = mappingSchema.safeParse(document)

  if (!isKeyValueMap) {
    const message = 'The file must be one mapping, not a list, a value or several documents.'

    return createInvalidConfig([{ message, path: '' }])
  }

  const { data: futureConfig, success: isNewerVersion } = futureSchema.safeParse(document)

  if (isNewerVersion) {
    return { state: ConfigState.Future, version: futureConfig.version }
  }

  const {
    data: config,
    error: schemaError,
    success: isSchemaValid,
  } = configSchema.safeParse(document)

  if (!isSchemaValid) {
    const issues = schemaError.issues.map(({ message, path: issuePath }) => ({
      message,
      path: z.core.toDotPath(issuePath),
    }))

    return createInvalidConfig(issues)
  }

  return { config, state: ConfigState.Loaded }
}

export const parseConfig = (configText: ReadableConfigFile['text']) =>
  parseConfigFile({ text: configText })
