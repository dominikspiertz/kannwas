import type { Store } from '../../db'
import { closeStore, locateStore, migrateStore, openStore } from '../../db'
import { adoptConfig } from './adopt-definition-use-case'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { InitStoreError } from './init.errors'
import type { InitProjectInput, InitProjectResult } from './init-project-use-case.types'
import { InitState } from './init-project-use-case.types'
import { inspectProject } from './inspect-project-use-case'
import { ProjectState } from './inspect-project-use-case.types'
import { writeInstanceFiles } from './instance-file-client'
import { createStages } from './stage-service'

export const initProject = async ({
  board,
  now,
  projectDir,
  statuses,
}: InitProjectInput): Promise<InitProjectResult> => {
  const inspectionResult = await inspectProject(projectDir)

  if (inspectionResult.state === ConfigState.Loaded) {
    return { state: InitState.AlreadyInitialized }
  }

  const isReadyToInitialize =
    inspectionResult.state === ProjectState.Uninitialized ||
    inspectionResult.state === ProjectState.HalfInitialized

  if (!isReadyToInitialize) {
    return { inspectionResult, state: InitState.Refused }
  }

  const configText = renderConfigFile({ board, stages: createStages(statuses) })
  const { written } = await writeInstanceFiles({ configText, projectDir })

  let store: Store | undefined

  try {
    store = openStore(projectDir)
    migrateStore(store)
    adoptConfig(store, { agentFiles: {}, configText, now })
  } catch (error) {
    throw new InitStoreError({ cause: error, storeLocation: locateStore(projectDir) })
  } finally {
    if (store) {
      closeStore(store)
    }
  }

  return { state: InitState.Initialized, written }
}
