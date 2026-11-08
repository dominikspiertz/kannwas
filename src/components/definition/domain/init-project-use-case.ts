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
import { AdoptionRefusedError } from './adopt.errors'
import { adoptConfig } from './adopt-definition-use-case'
import { AdoptionState } from './adopt-definition-use-case.types'
import { readAgentFiles } from './agent-file-client'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { InitError } from './init.errors'
import { InitProblem } from './init.types'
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
import { canInitializeProject } from './project-service'
import { createStages } from './stage-service'
import { readSystemPromptFile } from './system-prompt-file-client'

const setupStore = ({ configText, now, projectDir, agentFiles, systemPrompt }: SetupStoreInput) => {
  const store = openStore(projectDir)

  try {
    migrateStore(store)
    const adoptConfigResult = adoptConfig(store, { agentFiles, configText, now, systemPrompt })

    // The config was just rendered and names no agent, so a refusal is a defect, not a user error.
    if (
      adoptConfigResult.state === AdoptionState.ConfigRefused ||
      adoptConfigResult.state === AdoptionState.AgentsRefused
    ) {
      throw new AdoptionRefusedError(adoptConfigResult)
    }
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
  chooseBoard,
  now,
  projectDir,
}: InitProjectInput): Promise<InitProjectResult> => {
  const inspectionResult = await inspectProject(projectDir)

  if (inspectionResult.state === ConfigState.Loaded) {
    return { state: InitState.AlreadyInitialized }
  }

  if (!canInitializeProject(inspectionResult)) {
    throw new InitError({ inspectionResult, problem: InitProblem.Refused })
  }

  const board = await chooseBoard()

  if (!board) {
    return { state: InitState.Cancelled }
  }

  const { statuses } = await requireBoard({ board, projectDir })
  const hasExistingStore = await storeExists(projectDir)
  const agentFiles = await readAgentFiles(projectDir)
  const systemPrompt = await readSystemPromptFile(projectDir)
  const configText = renderConfigFile({
    board: { adapter: board.name },
    stages: createStages(statuses),
  })
  const { written } = await writeInstanceFiles({ configText, projectDir })

  try {
    setupStore({ agentFiles, configText, now, projectDir, systemPrompt })
  } catch (error) {
    const isUninitialized = inspectionResult.state === ProjectState.Uninitialized

    const [rollbackResult] = await Promise.allSettled([
      removeInitLeftovers({ hasExistingStore, isUninitialized, projectDir, written }),
    ])
    const rollbackCause =
      rollbackResult.status === 'rejected' ? convertToError(rollbackResult.reason) : undefined

    // biome-ignore lint/style/useErrorCause: InitError takes the cause in its input and passes it on to AppError
    throw new InitError({
      cause: error,
      problem: InitProblem.StoreFailed,
      rollbackCause,
      storeLocation: locateStore(projectDir),
    })
  }

  return { state: InitState.Initialized, written }
}
