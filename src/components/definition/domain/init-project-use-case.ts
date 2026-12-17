import { closeStore, locateStore, migrateStore, openStore } from '../../../db'
import { convertToError } from '../../../shared/utils'
import { requireBoard } from '../../board'
import { ExecutableState, findExecutables, HarnessId, harnesses } from '../../harness'
import { AdoptionRefusedError } from './adopt.errors'
import { adoptConfig } from './adopt-definition-use-case'
import { AdoptionState } from './adopt-definition-use-case.types'
import { readAgentFiles } from './agent-file-client'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { InitError } from './init.errors'
import { InitProblem } from './init.types'
import type {
  AbortInitInput,
  InitProjectInput,
  InitProjectResult,
  SetupStoreInput,
  WriteInitFilesInput,
} from './init-project-use-case.types'
import { InitState } from './init-project-use-case.types'
import { inspectProject } from './inspect-project-use-case'
import {
  findCreatedInstanceEntries,
  listInstanceEntries,
  removeInstanceEntries,
  writeInstanceFiles,
} from './instance-file-client'
import { canInitializeProject } from './project-service'
import { createStages } from './stage-service'
import { readSystemPromptFiles } from './system-prompt-file-client'
import { createSystemPrompt } from './system-prompt-service'

const setupStore = async ({
  configText,
  now,
  projectDir,
  agentFiles,
  systemPrompt,
}: SetupStoreInput) => {
  const store = openStore(projectDir)

  try {
    await migrateStore(store)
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

/**
 * Undoes what init created and throws: a failed undo does not replace the first error, it is
 * named in it, with the entries left to remove by hand.
 */
const abortInit = async ({ cause, ...findCreatedInstanceEntriesInput }: AbortInitInput) => {
  const { projectDir } = findCreatedInstanceEntriesInput
  const createdEntries = await findCreatedInstanceEntries(findCreatedInstanceEntriesInput)
  const [rollbackResult] = await Promise.allSettled([removeInstanceEntries(createdEntries)])

  const rollbackCause =
    rollbackResult.status === 'rejected' ? convertToError(rollbackResult.reason) : undefined

  throw new InitError({
    cause,
    createdEntries,
    problem: InitProblem.StoreFailed,
    rollbackCause,
    storeLocation: locateStore(projectDir),
  })
}

/**
 * The instance files, or a thrown InitError. The write removes the files it wrote itself, and the
 * folders it created for them go with the rest of what init created.
 */
const writeInitFiles = async ({
  instanceEntries,
  ...writeInstanceFilesInput
}: WriteInitFilesInput) => {
  const { projectDir } = writeInstanceFilesInput

  try {
    return await writeInstanceFiles(writeInstanceFilesInput)
  } catch (error) {
    return await abortInit({ cause: error, instanceEntries, projectDir, written: [] })
  }
}

/**
 * The harnesses installed on this machine, or Claude Code when none is, so that the config names one
 * and doctor tells what to install.
 */
const listInstalledHarnesses = (projectDir: string) => {
  const installedHarnesses = harnesses.flatMap(harness => {
    const { state } = findExecutables({ harness, projectDir })

    return state === ExecutableState.Found ? [{ id: harness.id }] : []
  })

  return installedHarnesses.length > 0 ? installedHarnesses : [{ id: HarnessId.ClaudeCode }]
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
  const instanceEntries = await listInstanceEntries(projectDir)
  const agentFiles = await readAgentFiles(projectDir)
  const systemPrompt = createSystemPrompt(await readSystemPromptFiles(projectDir))
  const configText = renderConfigFile({
    board: { adapter: board.name },
    harnesses: listInstalledHarnesses(projectDir),
    stages: createStages(statuses),
  })
  const { written } = await writeInitFiles({ configText, instanceEntries, projectDir })

  try {
    await setupStore({ agentFiles, configText, now, projectDir, systemPrompt })
  } catch (error) {
    await abortInit({ cause: error, instanceEntries, projectDir, written })
  }

  return { state: InitState.Initialized, written }
}
