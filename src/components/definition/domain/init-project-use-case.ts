import {
  closeStore,
  locateStore,
  migrateStore,
  openStore,
  removeStore,
  storeExists,
} from '../../../db'
import { convertToError } from '../../../shared/utils'
import { requireBoard } from '../../board'
import { adoptConfig } from './adopt-definition-use-case'
import { readAgentFiles } from './agent-file-client'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { InitStoreError } from './init.errors'
import type {
  InitProjectInput,
  InitProjectResult,
  RemoveInitLeftoversInput,
  SetupStoreInput,
} from './init-project-use-case.types'
import { InitState } from './init-project-use-case.types'
import { inspectProject } from './inspect-project-use-case'
import { ProjectState } from './inspect-project-use-case.types'
import { removeInstanceDir, removeInstanceFiles, writeInstanceFiles } from './instance-file-client'
import { createStages } from './stage-service'

const setupStore = ({ configText, now, projectDir, agentFiles }: SetupStoreInput) => {
  const store = openStore(projectDir)

  try {
    migrateStore(store)
    adoptConfig(store, { agentFiles, configText, now })
  } finally {
    closeStore(store)
  }
}

const removeInitLeftovers = async ({
  hasExistingStore,
  isUninitialized,
  projectDir,
  written,
}: RemoveInitLeftoversInput) => {
  await removeInstanceFiles(written)

  if (!hasExistingStore) {
    await removeStore(projectDir)
  }

  if (isUninitialized) {
    await removeInstanceDir(projectDir)
  }
}

export const initProject = async ({
  board,
  now,
  projectDir,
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

  const { statuses } = await requireBoard({ board, projectDir })
  const hasExistingStore = await storeExists(projectDir)
  const agentFiles = await readAgentFiles(projectDir)
  const configText = renderConfigFile({
    board: { adapter: board.name },
    stages: createStages(statuses),
  })
  const { written } = await writeInstanceFiles({ configText, projectDir })

  try {
    setupStore({ agentFiles, configText, now, projectDir })
  } catch (error) {
    const isUninitialized = inspectionResult.state === ProjectState.Uninitialized

    const [rollbackResult] = await Promise.allSettled([
      removeInitLeftovers({ hasExistingStore, isUninitialized, projectDir, written }),
    ])
    const rollbackCause =
      rollbackResult.status === 'rejected' ? convertToError(rollbackResult.reason) : undefined

    // biome-ignore lint/style/useErrorCause: InitStoreError takes the cause in its input and passes it on to AppError
    throw new InitStoreError({
      cause: error,
      rollbackCause,
      storeLocation: locateStore(projectDir),
    })
  }

  return { state: InitState.Initialized, written }
}
