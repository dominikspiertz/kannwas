import { confirm, isCancel, log, outro, select } from '@clack/prompts'
import type { InspectedBoard } from '../../../board'
import { BoardSourceState, inspectBoards } from '../../../board'
import { initProject } from '../../domain/init-project-use-case'
import { InitState } from '../../domain/init-project-use-case.types'
import type { RunInitCommandInput } from './init-command.types'
import { InitExitCode } from './init-command.types'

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

  const isConfirmed = await confirm({
    message: `Create a Kannwas project in ${projectDir} on ${chosenBoard.name}?`,
  })

  if (isCancel(isConfirmed) || !isConfirmed) {
    return
  }

  return chosenBoard
}

export const runInitCommand = async (input: RunInitCommandInput) => {
  const initResult = await initProject({ ...input, chooseBoard: () => chooseBoard(input) })

  switch (initResult.state) {
    case InitState.AlreadyInitialized:
      log.info('This project is already initialized. Nothing was changed.')
      break
    case InitState.Cancelled:
      outro('Nothing was changed.')
      break
    case InitState.Initialized:
      log.success(`Initialized Kannwas in ${input.projectDir}.`)
      break
    default:
      return initResult satisfies never
  }

  return InitExitCode.Success
}
