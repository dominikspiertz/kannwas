import type { z } from 'zod'
import type { FindExecutablesInput } from './executable-client.types'
import type { Harness, HarnessSetup } from './harness.types'
import type { harnessSchema } from './harness-schema'

export interface RequireHarnessInput extends Pick<FindExecutablesInput, 'projectDir'> {
  harnessId: Harness['id']
  /**
   * The harnesses of the config, one of which is the harness to run.
   */
  harnesses: (Pick<z.output<typeof harnessSchema>, 'id'> & Pick<FindExecutablesInput, 'options'>)[]
}

export interface RequireHarnessResult extends Pick<HarnessSetup, 'drivenExecutablePath'> {
  harness: Harness
}
