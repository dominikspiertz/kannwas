import type { InitProjectInput } from '../../domain/init-project-use-case.types'

export const InitExitCode = {
  Failure: 1,
  Success: 0,
} as const

export type InitExitCode = (typeof InitExitCode)[keyof typeof InitExitCode]

export type RunInitCommandInput = Omit<InitProjectInput, 'board'>
