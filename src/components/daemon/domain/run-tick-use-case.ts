import type { Store } from '../../../db'
import { reconcileBoard } from '../../board'
import { syncDefinition } from '../../definition'
import { sweepLeases } from '../../run'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'
import { dispatchTickets } from './dispatch-tickets-use-case'
import type { RunTickInput, RunTickResult } from './run-tick-use-case.types'

/**
 * One pass of the loop, in this order: adopt a changed definition, close runs that nobody works
 * on, take over what moved on the board, and last start the agents, so a start always uses the
 * definition that was adopted a moment ago. The definition and its parsed config are resolved
 * once here and handed down. The daemon calls it every tick; a test calls it directly.
 */
export const runTick = async (
  store: Store,
  { board, currentRuns, now, projectDir, ...dispatchInput }: RunTickInput
): Promise<RunTickResult> => {
  const { adoption, config, definition } = await syncDefinition(store, { now, projectDir })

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

  const dispatch = dispatchTickets(store, {
    ...dispatchInput,
    board,
    config,
    currentRuns,
    definition,
    projectDir,
  })

  return { adoption, dispatch, reconciliation, strandedRuns }
}
