import type { Run, Ticket } from '../../../db'
import { CommandVerb } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { appCommandName, trailingStopPattern } from '../../../shared/utils'
import type { AdoptConfigResult } from '../../definition'
import { AdoptionRefusedError, AdoptionState } from '../../definition'
import type { ExecutedCommand } from './execute-commands-use-case.types'
import type { TickOutcome } from './run-daemon-use-case.types'
import type { RunTickResult } from './run-tick-use-case.types'
import type { Notice } from './tick-notice-service.types'
import { NoticeLevel } from './tick-notice-service.types'
import { describeStall } from './ticket-condition-service'

const hashLength = 8

const createAdoptionNotices = (
  adoption: AdoptConfigResult,
  previousRefusalReason?: TickOutcome['refusalReason']
): Notice[] => {
  if (adoption.state === AdoptionState.Adopted) {
    const hash = adoption.definition.hash.slice(0, hashLength)

    return [{ level: NoticeLevel.Info, message: `Adopted a new definition (${hash}).` }]
  }

  const refusalReason = describeRefusal(adoption)

  if (refusalReason === undefined || refusalReason === previousRefusalReason) {
    return []
  }

  return [{ level: NoticeLevel.Warn, message: `Kept the current definition. ${refusalReason}` }]
}

const createCommandNotice = ({ command, error, ticket }: ExecutedCommand): Notice => {
  if (error !== undefined) {
    const subject = ticket ? ` ${ticket.externalId}` : ''

    return { level: NoticeLevel.Warn, message: `Could not ${command.verb}${subject}: ${error}` }
  }

  return {
    level: NoticeLevel.Info,
    message:
      command.verb === CommandVerb.Cancel
        ? `Cancelling the run on ${ticket.externalId}. It waits for a person.`
        : `Cleared ${ticket.externalId} to run.`,
  }
}

/**
 * The reason a tick kept the current definition, when it refused a new one. The daemon keeps it for
 * the next tick to compare itself with.
 */
export const describeRefusal = (adoption: AdoptConfigResult): string | undefined =>
  adoption.state === AdoptionState.AgentsRefused || adoption.state === AdoptionState.ConfigRefused
    ? AdoptionRefusedError.describe(adoption)
    : undefined

/**
 * What a person running the daemon should read about a tick. A refusal of the definition repeats on
 * every tick until a file is fixed, so it is told once: only when its reason differs from the one of
 * the tick before.
 */
export const createTickNotices = (
  { adoption, executeCommandsResult, dispatch, strandedRuns }: RunTickResult,
  previousRefusalReason?: TickOutcome['refusalReason']
): Notice[] => [
  ...createAdoptionNotices(adoption, previousRefusalReason),
  ...strandedRuns.map(({ id }) => ({
    level: NoticeLevel.Warn,
    message: `Run ${id} had no lease any more. It is closed as stranded.`,
  })),
  ...executeCommandsResult.map(createCommandNotice),
  ...dispatch.startedTickets.map(({ externalId }) => ({
    level: NoticeLevel.Info,
    message: `Started the agent on ${externalId}.`,
  })),
  ...dispatch.stalledTickets.map(({ externalId, failureCount }) => ({
    level: NoticeLevel.Warn,
    message: `${externalId} is stalled: ${describeStall({ failureCount })}.`,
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

/**
 * What a person reads about a tick that failed. A failure repeats on every tick until its cause is
 * fixed, so it is told once: only when its message differs from the one of the tick before.
 */
export const createTickErrorNotices = (
  error: Error,
  previousErrorMessage?: TickOutcome['errorMessage']
): Notice[] => {
  if (error.message === previousErrorMessage) {
    return []
  }

  return [
    {
      level: NoticeLevel.Error,
      message: `A tick failed: ${error.message.replace(trailingStopPattern, '')}. The daemon keeps running and ticks again.`,
    },
  ]
}

/**
 * What a person reads when the daemon could not remove its row from the store as it stopped. The
 * row names a pid that no longer lives, which the next daemon takes over.
 */
export const createReleaseErrorNotice = (error: Error): Notice => ({
  level: NoticeLevel.Warn,
  message: `Could not release the lock: ${error.message.replace(trailingStopPattern, '')}. The next "${appCommandName} up" takes it over.`,
})
