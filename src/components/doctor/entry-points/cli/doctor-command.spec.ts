import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { CliExitCode } from '../../../../shared/errors'
import { DoctorError } from '../../domain/doctor.errors'
import { createTestCheckedResult } from '../../domain/doctor.fixtures'
import { CheckState, DoctorArea } from '../../domain/doctor.types'
import { formatDoctorReport } from '../../domain/format-doctor-report-service'
import * as RunDoctorUseCase from '../../domain/run-doctor-use-case'
import { doctorCommand } from './doctor-command'

const projectDir = '/project'

describe('doctor-command', () => {
  beforeEach(() => {
    spyOn(console, 'info').mockReturnValue()
  })

  describe('doctorCommand', () => {
    it('runs the checks of the area the person named', async () => {
      const runDoctor = spyOn(RunDoctorUseCase, 'runDoctor')
      runDoctor.mockResolvedValueOnce([])

      await doctorCommand({ optionalArgs: { area: DoctorArea.Project }, options: {}, projectDir })

      expect(runDoctor).toHaveBeenNthCalledWith(1, { area: DoctorArea.Project, projectDir })
    })

    it('runs every check when the person named no area', async () => {
      const runDoctor = spyOn(RunDoctorUseCase, 'runDoctor')
      runDoctor.mockResolvedValueOnce([])

      await doctorCommand({ optionalArgs: {}, options: {}, projectDir })

      expect(runDoctor).toHaveBeenNthCalledWith(1, { area: undefined, projectDir })
    })

    it('refuses an area there is none of', async () => {
      const checkNonsense = doctorCommand({
        optionalArgs: { area: 'nonsense' },
        options: {},
        projectDir,
      })
      await expect(checkNonsense).rejects.toThrow(DoctorError)
    })

    it('prints the results as JSON with --json', async () => {
      const checkedResults = [createTestCheckedResult()]
      spyOn(RunDoctorUseCase, 'runDoctor').mockResolvedValueOnce(checkedResults)

      await doctorCommand({ optionalArgs: {}, options: { json: true }, projectDir })

      expect(console.info).toHaveBeenNthCalledWith(1, JSON.stringify(checkedResults, undefined, 2))
    })

    it('prints the report as text without --json', async () => {
      const checkedResults = [createTestCheckedResult()]
      spyOn(RunDoctorUseCase, 'runDoctor').mockResolvedValueOnce(checkedResults)

      await doctorCommand({ optionalArgs: {}, options: {}, projectDir })

      expect(console.info).toHaveBeenNthCalledWith(1, formatDoctorReport(checkedResults))
    })

    it('fails when a check failed', async () => {
      spyOn(RunDoctorUseCase, 'runDoctor').mockResolvedValueOnce([
        createTestCheckedResult({ state: CheckState.Failed }),
      ])

      const exitCode = await doctorCommand({ optionalArgs: {}, options: {}, projectDir })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('succeeds when a check only warned', async () => {
      spyOn(RunDoctorUseCase, 'runDoctor').mockResolvedValueOnce([
        createTestCheckedResult({ state: CheckState.Warning }),
      ])

      const exitCode = await doctorCommand({ optionalArgs: {}, options: {}, projectDir })

      expect(exitCode).toBe(CliExitCode.Success)
    })
  })
})
