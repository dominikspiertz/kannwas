import type { InitProjectInput } from '../../domain/init-project-use-case.types'

export type RunInitCommandInput = Omit<InitProjectInput, 'chooseBoard'>
