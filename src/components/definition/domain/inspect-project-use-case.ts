import { ConfigState } from './config.types'
import type {
  DamagedProject,
  InspectProjectResult,
  StoreUnreadableProject,
} from './inspect-project-use-case.types'
import { ProjectState } from './inspect-project-use-case.types'
import { inspectStore } from './inspect-store-use-case'
import { StoreState } from './inspect-store-use-case.types'
import { listInstanceFiles } from './instance-file-client'
import { inspectConfig } from './load-config-use-case'

const findStoreProblem = async (
  projectDir: string
): Promise<DamagedProject | StoreUnreadableProject | undefined> => {
  const storeInspection = await inspectStore(projectDir)

  switch (storeInspection.state) {
    case StoreState.Missing:
      return
    case StoreState.Ready:
      return storeInspection.currentDefinition
        ? { existingDefinition: storeInspection.currentDefinition, state: ProjectState.Damaged }
        : undefined
    case StoreState.Locked:
    case StoreState.Unreadable:
      return {
        cause: storeInspection.cause,
        state: ProjectState.StoreUnreadable,
        storeLocation: storeInspection.storeLocation,
      }
    default:
      return storeInspection satisfies never
  }
}

export const inspectProject = async (projectDir: string): Promise<InspectProjectResult> => {
  const configInspection = await inspectConfig(projectDir)

  if (configInspection.state !== ConfigState.Missing) {
    return configInspection
  }

  const storeProblem = await findStoreProblem(projectDir)

  if (storeProblem) {
    return storeProblem
  }

  const instanceFiles = await listInstanceFiles(projectDir)

  if (instanceFiles.length > 0) {
    return { state: ProjectState.HalfInitialized }
  }

  return { state: ProjectState.Uninitialized }
}
