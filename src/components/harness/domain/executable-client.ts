import type { Harness } from './harness.types'

/**
 * The first executable the harness needs that is not on the PATH: its own command, then the others.
 */
export const findMissingExecutable = ({ command, neededExecutables = [] }: Harness) =>
  [command, ...neededExecutables].find(executable => !Bun.which(executable))
