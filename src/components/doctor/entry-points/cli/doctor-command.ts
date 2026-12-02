import { CliExitCode } from '../../../../shared/errors'
import { CheckState } from '../../domain/doctor.types'
import { formatDoctorReport } from '../../domain/format-doctor-report-service'
import { runDoctor } from '../../domain/run-doctor-use-case'
import type { DoctorCommandInput } from './doctor-command.types'

export const doctorCommand = async ({
  area,
  json: shouldPrintJson,
  projectDir,
}: DoctorCommandInput) => {
  const checkedResults = await runDoctor({ area, projectDir })

  console.info(
    shouldPrintJson
      ? JSON.stringify(checkedResults, undefined, 2)
      : formatDoctorReport(checkedResults)
  )

  const hasFailedCheck = checkedResults.some(({ state }) => state === CheckState.Failed)

  return hasFailedCheck ? CliExitCode.Failure : CliExitCode.Success
}
