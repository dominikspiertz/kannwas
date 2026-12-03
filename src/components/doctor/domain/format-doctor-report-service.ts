import { Separator } from '../../../shared/utils'
import type { CheckedResult } from './doctor.types'
import { CheckState } from './doctor.types'

const symbols: Record<CheckState, string> = {
  [CheckState.Failed]: '✗',
  [CheckState.Ok]: '✓',
  [CheckState.Skipped]: '–',
  [CheckState.Warning]: '⚠',
}

const reportedStates = [CheckState.Ok, CheckState.Warning, CheckState.Failed, CheckState.Skipped]

const formatTotals = (checkedResults: CheckedResult[]) =>
  reportedStates
    .map(state => ({
      count: checkedResults.filter(result => result.state === state).length,
      state,
    }))
    .filter(({ count }) => count > 0)
    .map(({ count, state }) => `${count} ${state}`)
    .join(Separator.Middot)

/**
 * One line per check, with the fix under a warning or a failure, and the totals last.
 */
export const formatDoctorReport = (checkedResults: CheckedResult[]) => {
  const idWidth = Math.max(...checkedResults.map(({ id }) => id.length))

  const resultLines = checkedResults.flatMap(({ fix, id, state, summary }) => [
    `${symbols[state]} ${id.padEnd(idWidth)}  ${summary}`,
    ...(fix
      ? fix
          .split(Separator.Newline)
          .map(fixLine => `  ${Separator.Space.repeat(idWidth)}  ${fixLine}`)
      : []),
  ])

  return [...resultLines, '', formatTotals(checkedResults)].join(Separator.Newline)
}
