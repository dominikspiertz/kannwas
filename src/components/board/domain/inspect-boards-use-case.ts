import type { InspectBoardsInput, InspectedBoard } from './inspect-boards-use-case.types'
import { listBoards } from './registry-service'

export const inspectBoards = async ({
  projectDir,
}: InspectBoardsInput): Promise<InspectedBoard[]> =>
  await Promise.all(
    listBoards().map(async board => ({ board, source: await board.inspectSource(projectDir) }))
  )
