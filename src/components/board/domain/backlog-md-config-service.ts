import { z } from 'zod'
import { Separator } from '../../../shared/utils'
import type { ParseBacklogMdConfigResult } from './backlog-md-config-service.types'
import { BacklogMdConfigState } from './backlog-md-config-service.types'
import { backlogMdConfigTextSchema } from './backlog-md-schema'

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

    return { message: issues.join(Separator.Semicolon), state: BacklogMdConfigState.Invalid }
  }

  return { state: BacklogMdConfigState.Loaded, statuses: backlogMdConfig.statuses }
}
