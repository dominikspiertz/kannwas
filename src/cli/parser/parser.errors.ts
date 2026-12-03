import type { ZodError } from 'zod'
import { AppError } from '../../shared/errors'
import { Separator } from '../../shared/utils'

/**
 * What a person typed does not fit the schema of the command. The message of each issue is the
 * one its schema wrote for the person.
 */
export class CommandInputError extends AppError {
  constructor({ issues }: ZodError) {
    super('command-input', issues.map(({ message }) => message).join(Separator.Newline))
  }
}
