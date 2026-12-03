import { appCommandName, appName, Separator } from '../../../shared/utils'
import type { InspectStoreResult, ReadyStore } from '../../definition'
import { StoreState } from '../../definition'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

const restoreHint = `Restore .${appCommandName}/project.db from a backup.`

// SQLite lists up to a hundred lines of findings; the first ones say what kind of damage it is.
const maxFindingLines = 5

/**
 * The check result for a store that could not be opened to look inside.
 */
export const describeUnusableStore = (
  inspectStoreResult: Exclude<InspectStoreResult, ReadyStore>
): CheckResult => {
  switch (inspectStoreResult.state) {
    case StoreState.Missing:
      return { state: CheckState.Skipped, summary: 'There is no store yet.' }
    case StoreState.Locked:
      return {
        fix: 'Run doctor again when the process that holds the store lets go of it.',
        state: CheckState.Warning,
        summary: 'Another process holds the store, so it was not checked.',
      }
    case StoreState.Unreadable:
      return {
        fix: restoreHint,
        state: CheckState.Failed,
        summary: `${appName} cannot read its store: ${inspectStoreResult.cause.message}.`,
      }
    default:
      return inspectStoreResult satisfies never
  }
}

/**
 * The check result for what the integrity check of a store found: nothing when it is sound.
 */
export const describeIntegrity = (findings: string[]): CheckResult => {
  if (findings.length === 0) {
    return { state: CheckState.Ok, summary: 'The store passes the integrity check of SQLite.' }
  }

  const findingLines = findings
    .flatMap(finding => finding.split(Separator.Newline))
    .filter(line => line !== '')

  return {
    fix: [restoreHint, ...findingLines.slice(0, maxFindingLines)].join(Separator.Newline),
    state: CheckState.Failed,
    summary: 'The store is damaged.',
  }
}
