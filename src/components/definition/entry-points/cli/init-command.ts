import { confirm, isCancel, log, outro } from '@clack/prompts'
import { InvalidConfigError } from '../../domain/config.errors'
import { InitStoreError } from '../../domain/init.errors'
import { initProject } from '../../domain/init-project-use-case'
import type { InitProjectInput, RefusedProject } from '../../domain/init-project-use-case.types'
import { InitState } from '../../domain/init-project-use-case.types'
import { ProjectState } from '../../domain/inspect-project-use-case.types'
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

const reportInitFailure = (error: unknown) => {
  if (!(error instanceof InitStoreError)) {
    throw error
  }

  log.error(error.message)

  return InitExitCode.Failure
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

export const runInitCommand = async (input: InitProjectInput) => {
  const isConfirmed = await confirm({
    message: `Create a Kannwas project in ${input.projectDir}?`,
  })

  if (isCancel(isConfirmed) || !isConfirmed) {
    outro('Nothing was changed.')

    return InitExitCode.Success
  }

  try {
    return await initializeProject(input)
  } catch (error) {
    return reportInitFailure(error)
  }
}
