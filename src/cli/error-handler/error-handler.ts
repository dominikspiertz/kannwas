import { log } from '@clack/prompts'
import { AppError, CliExitCode } from '../../shared/errors'

/**
 * The one place a command's error is judged: operational errors are told to the person,
 * anything else is a bug and surfaces raw.
 */
export const handleCliError = (error: unknown) => {
  if (!(error instanceof AppError) || error.isCatastrophic) {
    throw error
  }

  log.error(error.message)

  return CliExitCode.Failure
}
