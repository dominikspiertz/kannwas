import { z } from 'zod'
import { yamlTextSchema } from '../../../shared/utils'
import type { ParseConfigResult } from './config.types'
import { ConfigState } from './config.types'
import type { ReadableConfigFile } from './config-file-client.types'
import { configSchema, configVersion } from './config-schema'

const mappingSchema = z.record(z.string(), z.unknown())
const futureSchema = z.looseObject({ version: z.int().gt(configVersion) })

export const parseConfig = (configText: ReadableConfigFile['text']): ParseConfigResult => {
  const {
    data: document,
    error: yamlError,
    success: isYamlReadable,
  } = yamlTextSchema.safeParse(configText)

  if (!isYamlReadable) {
    const issues = yamlError.issues.map(({ message }) => ({ message, path: '' }))

    return { issues, state: ConfigState.Invalid }
  }

  if (document === null) {
    return { state: ConfigState.Empty }
  }

  const { success: isKeyValueMap } = mappingSchema.safeParse(document)

  if (!isKeyValueMap) {
    const message = 'The file must be one mapping, not a list, a value or several documents.'

    return { issues: [{ message, path: '' }], state: ConfigState.Invalid }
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
    const issues = schemaError.issues.map(({ message, path }) => ({
      message,
      path: z.core.toDotPath(path),
    }))

    return { issues, state: ConfigState.Invalid }
  }

  return { config, state: ConfigState.Loaded }
}
