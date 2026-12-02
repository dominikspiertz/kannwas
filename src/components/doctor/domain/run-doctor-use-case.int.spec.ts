import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { initProject } from '../../definition'
import { CheckState, DoctorArea } from './doctor.types'
import { runDoctor } from './run-doctor-use-case'

describe('run-doctor-use-case', () => {
  let projectDir: FilePath

  beforeEach(() => {
    freezeClock()
    projectDir = createTempDir()
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('runDoctor', () => {
    it('checks the project of a directory with nothing in it as failed', async () => {
      const checkedResults = await runDoctor({ projectDir })

      expect(checkedResults).toEqual([
        expect.objectContaining({
          area: DoctorArea.Project,
          id: 'project',
          state: CheckState.Failed,
        }),
        expect.objectContaining({
          area: DoctorArea.Project,
          id: 'store',
          state: CheckState.Skipped,
        }),
      ])
    })

    it('checks an initialized project as ok', async () => {
      const board = createTestBoard({
        source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
      })
      await initProject({ chooseBoard: async () => board, now: Date.now(), projectDir })

      const checkedResults = await runDoctor({ area: DoctorArea.Project, projectDir })

      expect(checkedResults).toEqual([
        expect.objectContaining({ id: 'project', state: CheckState.Ok }),
        expect.objectContaining({ id: 'store', state: CheckState.Ok }),
      ])
    })
  })
})
