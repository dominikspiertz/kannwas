import { confirm, isCancel, log, outro, select } from '@clack/prompts'
import type { InspectedBoard } from '../../../board'
import { BoardSourceState, inspectBoards } from '../../../board'
import { InvalidConfigError } from '../../domain/config.errors'
import { initProject } from '../../domain/init-project-use-case'
import type { InitProjectInput, RefusedProject } from '../../domain/init-project-use-case.types'
import { InitState } from '../../domain/init-project-use-case.types'
import { ProjectState } from '../../domain/inspect-project-use-case.types'
import type { RunInitCommandInput } from './init-command.types'
import { InitExitCode } from './init-command.types'

const describeRefusal = (inspectionResult: RefusedProject['inspectionResult']) => {
  switch (inspectionResult.state) {
    case ProjectState.Damaged:
      return 'The store holds a config that was adopted before, but config.yaml is gone. Restore config.yaml from version control, or move .kannwas/project.db aside to start over.'
    case ProjectState.StoreUnreadable:
      return `Kannwas cannot read its existing store (${inspectionResult.storeLocation}). Move the file aside and run "kannwas init" again.`
    default:
      return InvalidConfigError.describe(inspectionResult)
  }
}

const initializeProject = async (input: InitProjectInput) => {
  const initResult = await initProject(input)

  if (initResult.state === InitState.Refused) {
    log.error(describeRefusal(initResult.inspectionResult))

    return InitExitCode.Failure
  }

  if (initResult.state === InitState.AlreadyInitialized) {
    log.info('This project is already initialized. Nothing was changed.')

    return InitExitCode.Success
  }

  log.success(`Initialized Kannwas in ${input.projectDir}.`)

  return InitExitCode.Success
}

const describeBoardSource = ({ source }: InspectedBoard) => {
  switch (source.state) {
    case BoardSourceState.Found:
      return 'found in this directory'
    case BoardSourceState.Invalid:
      return 'found, but its config cannot be read'
    case BoardSourceState.Missing:
      return 'not found in this directory yet'
    default:
      return source satisfies never
  }
}

const chooseBoard = async ({ projectDir }: Pick<RunInitCommandInput, 'projectDir'>) => {
  const inspectedBoards = await inspectBoards({ projectDir })

  const chosenBoard = await select({
    message: 'Which board does this project use?',
    options: inspectedBoards.map(inspectedBoard => ({
      hint: describeBoardSource(inspectedBoard),
      label: inspectedBoard.board.name,
      value: inspectedBoard.board,
    })),
  })

  if (isCancel(chosenBoard)) {
    return
  }

  return chosenBoard
}

export const runInitCommand = async (input: RunInitCommandInput) => {
  const board = await chooseBoard(input)

  if (!board) {
    outro('Nothing was changed.')

    return InitExitCode.Success
  }

  const isConfirmed = await confirm({
    message: `Create a Kannwas project in ${input.projectDir} on ${board.name}?`,
  })

  if (isCancel(isConfirmed) || !isConfirmed) {
    outro('Nothing was changed.')

    return InitExitCode.Success
  }

  return await initializeProject({ ...input, board })
}
