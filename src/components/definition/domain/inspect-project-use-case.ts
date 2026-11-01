import { resolveAgentsDir } from '../../../shared/utils'
import { isAgentsDirBlocked } from './agent-file-client'
import { ConfigState } from './config.types'
import type { InspectProjectResult } from './inspect-project-use-case.types'
import { ProjectState } from './inspect-project-use-case.types'
import { inspectStore } from './inspect-store-use-case'
import { StoreState } from './inspect-store-use-case.types'
import { listInstanceFiles } from './instance-file-client'
import { inspectConfig } from './load-config-use-case'

export const inspectProject = async (projectDir: string): Promise<InspectProjectResult> => {
  const configInspection = await inspectConfig(projectDir)
  const hasConfig = configInspection.state === ConfigState.Loaded
  const isConfigMissing = configInspection.state === ConfigState.Missing

  if (!(hasConfig || isConfigMissing)) {
    return configInspection
  }

  const inspectStoreResult = await inspectStore(projectDir)

  if (
    inspectStoreResult.state === StoreState.Locked ||
    inspectStoreResult.state === StoreState.Unreadable
  ) {
    return {
      cause: inspectStoreResult.cause,
      state: ProjectState.StoreUnreadable,
      storeLocation: inspectStoreResult.storeLocation,
    }
  }

  const currentDefinition =
    inspectStoreResult.state === StoreState.Ready ? inspectStoreResult.currentDefinition : undefined

  if (configInspection.state === ConfigState.Loaded) {
    return currentDefinition ? configInspection : { state: ProjectState.Unadopted }
  }

  if (currentDefinition) {
    return { existingDefinition: currentDefinition, state: ProjectState.Damaged }
  }

  if (await isAgentsDirBlocked(projectDir)) {
    return { agentsDir: resolveAgentsDir(projectDir), state: ProjectState.AgentsBlocked }
  }

  const instanceFiles = await listInstanceFiles(projectDir)

  if (instanceFiles.length > 0) {
    return { state: ProjectState.HalfInitialized }
  }

  return { state: ProjectState.Uninitialized }
}
