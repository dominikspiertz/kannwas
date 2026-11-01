import type { InitProjectInput } from '../../domain/init-project-use-case.types'

export const InitExitCode = {
  Success: 0,
} as const

export type InitExitCode = (typeof InitExitCode)[keyof typeof InitExitCode]

export type RunInitCommandInput = Omit<InitProjectInput, 'chooseBoard'>
