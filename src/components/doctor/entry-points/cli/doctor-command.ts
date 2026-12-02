import { CliExitCode } from '../../../../shared/errors'
import { DoctorError } from '../../domain/doctor.errors'
import { CheckState } from '../../domain/doctor.types'
import { formatDoctorReport } from '../../domain/format-doctor-report-service'
import { runDoctor } from '../../domain/run-doctor-use-case'
import type { DoctorCommandInput } from './doctor-command.types'
import { doctorArgsSchema, doctorOptionsSchema } from './doctor-command-schema'

export const doctorCommand = async ({ optionalArgs, options, projectDir }: DoctorCommandInput) => {
  const { data, success } = doctorArgsSchema.safeParse(optionalArgs)

  if (!success) {
    throw new DoctorError(`${optionalArgs.area}`)
  }

  const { area } = data
  const { json: shouldPrintJson } = doctorOptionsSchema.parse(options)
  const checkedResults = await runDoctor({ area, projectDir })

  console.info(
    shouldPrintJson
      ? JSON.stringify(checkedResults, undefined, 2)
      : formatDoctorReport(checkedResults)
  )

  const hasFailedCheck = checkedResults.some(({ state }) => state === CheckState.Failed)

  return hasFailedCheck ? CliExitCode.Failure : CliExitCode.Success
}
