import { z } from 'zod'
import { backlogMdConfigTextSchema } from './backlog-md-config-schema'
import type { ParseBacklogMdConfigResult } from './backlog-md-config-service.types'
import { BacklogMdConfigState } from './backlog-md-config-service.types'

export const parseBacklogMdConfig = (configText: string): ParseBacklogMdConfigResult => {
  const {
    data: backlogMdConfig,
    error: configError,
    success: isConfigValid,
  } = backlogMdConfigTextSchema.safeParse(configText)

  if (!isConfigValid) {
    const issues = configError.issues.map(
      ({ message, path }) => `${z.core.toDotPath(path) || 'config'}: ${message}`
    )

    return { message: issues.join('; '), state: BacklogMdConfigState.Invalid }
  }

  return { state: BacklogMdConfigState.Loaded, statuses: backlogMdConfig.statuses }
}
