import type { Run, Ticket } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { AdoptConfigResult } from '../../definition'
import { AdoptionRefusedError, AdoptionState } from '../../definition'
import type { RunTickResult } from './run-tick-use-case.types'
import type { Notice } from './tick-notice-service.types'
import { NoticeLevel } from './tick-notice-service.types'

const hashLength = 8

const createAdoptionNotices = (
  adoption: AdoptConfigResult,
  previousAdoptionState: AdoptConfigResult['state']
): Notice[] => {
  if (adoption.state === AdoptionState.Adopted) {
    const hash = adoption.definition.hash.slice(0, hashLength)

    return [{ level: NoticeLevel.Info, message: `Adopted a new definition (${hash}).` }]
  }

  if (adoption.state === previousAdoptionState) {
    return []
  }

  if (
    adoption.state === AdoptionState.AgentsRefused ||
    adoption.state === AdoptionState.ConfigRefused
  ) {
    const reason = AdoptionRefusedError.describe(adoption)

    return [{ level: NoticeLevel.Warn, message: `Kept the current definition. ${reason}` }]
  }

  return []
}

/**
 * What a person running the daemon should read about a tick. A refusal of the definition repeats on
 * every tick until a file is fixed, so it is told once: only when the state differs from the one of
 * the tick before.
 */
export const createTickNotices = (
  { adoption, dispatch, strandedRuns }: RunTickResult,
  previousAdoptionState: AdoptConfigResult['state']
): Notice[] => [
  ...createAdoptionNotices(adoption, previousAdoptionState),
  ...strandedRuns.map(({ id }) => ({
    level: NoticeLevel.Warn,
    message: `Run ${id} had no lease any more. It is closed as stranded.`,
  })),
  ...dispatch.startedTickets.map(({ externalId }) => ({
    level: NoticeLevel.Info,
    message: `Started the agent on ${externalId}.`,
  })),
  ...dispatch.stalledTickets.map(({ externalId }) => ({
    level: NoticeLevel.Warn,
    message: `${externalId} is stalled: its last two runs failed the same way. Nothing runs on it until a person clears it.`,
  })),
]

/**
 * What a person reads when the daemon is ready: that it watches the project, and one warning for
 * each run an earlier daemon left open.
 */
export const createReadyNotices = (
  projectDir: FilePath,
  strandedRuns: Pick<Run, 'id'>[]
): Notice[] => [
  {
    level: NoticeLevel.Info,
    message: `Watching the board of ${projectDir}. Press Ctrl-C to stop.`,
  },
  ...strandedRuns.map(({ id }) => ({
    level: NoticeLevel.Warn,
    message: `Run ${id} was left open by an earlier daemon. It is closed as stranded.`,
  })),
]

export const createRunClosedNotice = ({
  id,
  outcome,
  stopReason,
}: Pick<Run, 'id' | 'outcome' | 'stopReason'>): Notice => ({
  level: NoticeLevel.Info,
  message: `Run ${id} ended: ${outcome}, ${stopReason}.`,
})

export const createRunErrorNotice = (
  error: Error,
  { externalId }: Pick<Ticket, 'externalId'>
): Notice => ({
  level: NoticeLevel.Error,
  message: `The run on ${externalId} failed: ${error.message}`,
})

export const createTickErrorNotice = (error: Error): Notice => ({
  level: NoticeLevel.Error,
  message: `A tick failed: ${error.message} The daemon keeps running and ticks again.`,
})
