import { convertToError } from '../../../shared/utils'
import type { Check, CheckedResult } from './doctor.types'
import { CheckState } from './doctor.types'
import { checks } from './registry-service'
import type { RunDoctorInput } from './run-doctor-use-case.types'

const runCheck = async ({ area, id, run }: Check, projectDir: RunDoctorInput['projectDir']) => {
  try {
    const checkResult = await run({ projectDir })

    return { ...checkResult, area, id }
  } catch (error) {
    // A check that throws found a problem it did not expect: the report names it, and the others still run.
    return {
      area,
      id,
      state: CheckState.Failed,
      summary: `The check could not run: ${convertToError(error).message}`,
    }
  }
}

/**
 * The result of every check, in the order of the registry. A check reads what it needs itself, so
 * no check waits for another.
 */
export const runDoctor = async ({ area, projectDir }: RunDoctorInput): Promise<CheckedResult[]> => {
  const selectedChecks = area ? checks.filter(check => check.area === area) : checks

  return await Promise.all(selectedChecks.map(check => runCheck(check, projectDir)))
}
