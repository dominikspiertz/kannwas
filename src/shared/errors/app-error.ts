import type { AppErrorOptions } from './app-error.types'

export class AppError extends Error {
  readonly isCatastrophic: boolean

  constructor(
    name: string,
    message: string,
    { isCatastrophic = false, cause }: AppErrorOptions = {}
  ) {
    super(message, { cause })
    this.name = name
    this.isCatastrophic = isCatastrophic
  }
}
