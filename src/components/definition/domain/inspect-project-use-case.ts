import { closeStore, locateStore, openStore, storeExists } from '../../../db'
import { findCurrentDefinition } from '../data-access'
import { ConfigState } from './config.types'
import type {
  DamagedProject,
  InspectProjectResult,
  StoreUnreadableProject,
} from './inspect-project-use-case.types'
import { ProjectState } from './inspect-project-use-case.types'
import { listInstanceFiles } from './instance-file-client'
import { inspectConfig } from './load-config-use-case'

const findExistingDefinition = (projectDir: string) => {
  const store = openStore(projectDir)

  try {
    return findCurrentDefinition(store)
  } finally {
    closeStore(store)
  }
}

const findDamagedProject = (projectDir: string): DamagedProject | undefined => {
  const existingDefinition = findExistingDefinition(projectDir)

  if (existingDefinition) {
    return { existingDefinition, state: ProjectState.Damaged }
  }
}

const inspectStore = async (
  projectDir: string
): Promise<DamagedProject | StoreUnreadableProject | undefined> => {
  if (!(await storeExists(projectDir))) {
    return
  }

  try {
    return findDamagedProject(projectDir)
  } catch (error) {
    return {
      cause: error,
      state: ProjectState.StoreUnreadable,
      storeLocation: locateStore(projectDir),
    }
  }
}

export const inspectProject = async (projectDir: string): Promise<InspectProjectResult> => {
  const configInspection = await inspectConfig(projectDir)

  if (configInspection.state !== ConfigState.Missing) {
    return configInspection
  }

  const storeInspection = await inspectStore(projectDir)

  if (storeInspection) {
    return storeInspection
  }

  const instanceFiles = await listInstanceFiles(projectDir)

  if (instanceFiles.length > 0) {
    return { state: ProjectState.HalfInitialized }
  }

  return { state: ProjectState.Uninitialized }
}
