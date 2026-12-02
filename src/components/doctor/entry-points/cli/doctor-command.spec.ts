import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { CliExitCode } from '../../../../shared/errors'
import { DoctorError } from '../../domain/doctor.errors'
import { createTestCheckedResult } from '../../domain/doctor.fixtures'
import { CheckState, DoctorArea } from '../../domain/doctor.types'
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

      await doctorCommand({ optionalArgs: { area: DoctorArea.Project }, projectDir })

      expect(runDoctor).toHaveBeenNthCalledWith(1, { area: DoctorArea.Project, projectDir })
    })

    it('runs every check when the person named no area', async () => {
      const runDoctor = spyOn(RunDoctorUseCase, 'runDoctor')
      runDoctor.mockResolvedValueOnce([])

      await doctorCommand({ optionalArgs: {}, projectDir })

      expect(runDoctor).toHaveBeenNthCalledWith(1, { area: undefined, projectDir })
    })

    it('refuses an area there is none of', async () => {
      const checkNonsense = doctorCommand({ optionalArgs: { area: 'nonsense' }, projectDir })

      await expect(checkNonsense).rejects.toThrow(DoctorError)
    })

    it('fails when a check failed', async () => {
      spyOn(RunDoctorUseCase, 'runDoctor').mockResolvedValueOnce([
        createTestCheckedResult({ state: CheckState.Failed }),
      ])

      const exitCode = await doctorCommand({ optionalArgs: {}, projectDir })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('succeeds when a check only warned', async () => {
      spyOn(RunDoctorUseCase, 'runDoctor').mockResolvedValueOnce([
        createTestCheckedResult({ state: CheckState.Warning }),
      ])

      const exitCode = await doctorCommand({ optionalArgs: {}, projectDir })

      expect(exitCode).toBe(CliExitCode.Success)
    })
  })
})
