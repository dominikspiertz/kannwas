import type { Store } from '../../../db'
import { convertDurationToMs } from '../../../shared/utils'
import { reconcileBoard } from '../../board'
import { syncDefinition } from '../../definition'
import { removeEventsOfClosedRuns } from '../../event'
import { sweepLeases } from '../../run'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'
import { dispatchTickets } from './dispatch-tickets-use-case'
import { executeCommands } from './execute-commands-use-case'
import type { RunTickInput, RunTickResult } from './run-tick-use-case.types'

/**
 * One pass of the loop, in this order: adopt a changed definition, close runs that nobody works
 * on, take over what moved on the board, do what a person asked on the command line, start the
 * agents, and last remove old events. A start always uses the definition that was adopted a moment
 * ago. The definition and its parsed config are resolved once here and handed down. The daemon
 * calls it every tick; a test calls it directly.
 */
export const runTick = async (
  store: Store,
  { board, currentRuns, now, onAdoption, projectDir, ...dispatchInput }: RunTickInput
): Promise<RunTickResult> => {
  const { adoption, config, definition } = await syncDefinition(store, { now, projectDir })

  onAdoption(adoption)

  if (!definition) {
    throw new DaemonUnavailableError({ problem: DaemonProblem.NoDefinition })
  }

  const strandedRuns = sweepLeases(store, { now, runs: currentRuns })

  const reconciliation = await reconcileBoard(store, {
    board,
    now,
    projectDir,
    stages: config.stages,
  })

  // After the board, so a person's move on the board is adopted first; before the dispatch, so a `run`
  // starts in this tick.
  const executeCommandsResult = executeCommands(store, { config, currentRuns, now })

  const dispatch = dispatchTickets(store, {
    ...dispatchInput,
    board,
    config,
    currentRuns,
    definition,
    now,
    projectDir,
  })

  // Last, so a failure here holds up no other step.
  removeEventsOfClosedRuns(store, now - convertDurationToMs(config.policy.retention.events))

  return { dispatch, executeCommandsResult, reconciliation, strandedRuns }
}
