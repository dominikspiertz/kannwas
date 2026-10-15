import { migrate, openDb } from '../../db/sqlite'
import { resolveDbPath } from '../../shared/utils'
import { adoptConfig } from './adopt-definition-use-case'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { InitStoreError } from './init.errors'
import type {
  AdoptInNewStoreInput,
  InitProjectInput,
  InitProjectResult,
} from './init-project-use-case.types'
import { InitState } from './init-project-use-case.types'
import { writeInstanceFiles } from './instance-file-client'
import { inspectConfig } from './load-config-use-case'
import { createStages } from './stage-service'

const adoptInNewStore = ({ configText, now, projectDir }: AdoptInNewStoreInput) => {
  const db = openDb(resolveDbPath(projectDir))

  try {
    migrate(db)

    return adoptConfig(db, { agentFiles: {}, configText, now })
  } finally {
    db.$client.close()
  }
}

export const initProject = async ({
  board,
  now,
  projectDir,
  statuses,
}: InitProjectInput): Promise<InitProjectResult> => {
  const inspectionResult = await inspectConfig(projectDir)

  if (inspectionResult.state === ConfigState.Loaded) {
    return { state: InitState.AlreadyInitialized }
  }

  if (inspectionResult.state !== ConfigState.Uninitialized) {
    return { inspectionResult, state: InitState.Refused }
  }

  const stages = createStages(statuses)
  const configText = renderConfigFile({ board, stages })
  const { written } = await writeInstanceFiles({ configText, projectDir })

  try {
    const adoption = adoptInNewStore({ configText, now, projectDir })

    return { adoption, state: InitState.Initialized, written }
  } catch (error) {
    throw new InitStoreError({ cause: error })
  }
}
