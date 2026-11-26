import type { InitProjectInput } from '../../domain/init-project-use-case.types'

export type InitCommandInput = Omit<InitProjectInput, 'chooseBoard'>
