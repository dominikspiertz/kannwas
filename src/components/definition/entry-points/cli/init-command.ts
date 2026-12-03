import { confirm, isCancel, log, outro, select } from '@clack/prompts'
import { appName } from '../../../../shared/utils'
import type { InspectedBoard } from '../../../board'
import { BoardSourceState, inspectBoards } from '../../../board'
import { initProject } from '../../domain/init-project-use-case'
import { InitState } from '../../domain/init-project-use-case.types'
import type { InitCommandInput } from './init-command.types'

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

const chooseBoard = async ({ projectDir }: Pick<InitCommandInput, 'projectDir'>) => {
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
    message: `Create a ${appName} project in ${projectDir} on ${chosenBoard.name}?`,
  })

  if (isCancel(isConfirmed) || !isConfirmed) {
    return
  }

  return chosenBoard
}

export const initCommand = async (input: InitCommandInput) => {
  const initResult = await initProject({ ...input, chooseBoard: () => chooseBoard(input) })

  switch (initResult.state) {
    case InitState.AlreadyInitialized:
      log.info('This project is already initialized. Nothing was changed.')
      break
    case InitState.Cancelled:
      outro('Nothing was changed.')
      break
    case InitState.Initialized:
      log.success(`Initialized ${appName} in ${input.projectDir}.`)
      break
    default:
      return initResult satisfies never
  }
}
