import type { Check, CheckedResult } from './doctor.types'
import { checks } from './registry-service'
import type { RunDoctorInput } from './run-doctor-use-case.types'

const runCheck = async ({ area, id, run }: Check, projectDir: RunDoctorInput['projectDir']) => {
  const checkResult = await run({ projectDir })

  return { ...checkResult, area, id }
}

/**
 * The result of every check, in the order of the registry. A check reads what it needs itself, so
 * no check waits for another.
 */
export const runDoctor = async ({ area, projectDir }: RunDoctorInput): Promise<CheckedResult[]> => {
  const selectedChecks = area ? checks.filter(check => check.area === area) : checks

  return await Promise.all(selectedChecks.map(check => runCheck(check, projectDir)))
}
