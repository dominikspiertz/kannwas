import { z } from 'zod'
import { configSchema, configVersion } from '../schema'
import type { ParseConfigResult } from './config.types'
import { ConfigState } from './config.types'

const mappingSchema = z.record(z.string(), z.unknown())
const futureSchema = z.looseObject({ version: z.int().gt(configVersion) })

export const parseConfig = (text: string): ParseConfigResult => {
  let document: ReturnType<typeof Bun.YAML.parse>

  try {
    document = Bun.YAML.parse(text)
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        issues: [{ message: error.message, path: '' }],
        state: ConfigState.Invalid,
      }
    }

    throw error
  }

  if (document === null) {
    return { state: ConfigState.Empty }
  }

  const { success: isKeyValueMap } = mappingSchema.safeParse(document)

  if (!isKeyValueMap) {
    const message = 'The file must be one mapping, not a list, a value or several documents.'

    return { issues: [{ message, path: '' }], state: ConfigState.Invalid }
  }

  const { data: newer, success: isNewerVersion } = futureSchema.safeParse(document)

  if (isNewerVersion) {
    return { state: ConfigState.Future, version: newer.version }
  }

  const { data: config, error: invalid, success } = configSchema.safeParse(document)

  if (!success) {
    const issues = invalid.issues.map(({ message, path }) => ({
      message,
      path: z.core.toDotPath(path),
    }))

    return { issues, state: ConfigState.Invalid }
  }

  return { config, state: ConfigState.Loaded }
}
