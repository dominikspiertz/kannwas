import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as Db from '../../../db'
import { locateStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { initProject } from '../../definition'
import { checkStore } from './check-store-use-case'
import { CheckState } from './doctor.types'

describe('check-store-use-case', () => {
  let projectDir: FilePath

  beforeEach(() => {
    freezeClock()
    projectDir = createTempDir()
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('checkStore', () => {
    it('skips a project that has no store', async () => {
      const checkResult = await checkStore({ projectDir })
      expect(checkResult.state).toBe(CheckState.Skipped)
    })

    describe('an initialized project', () => {
      beforeEach(async () => {
        const board = createTestBoard({
          source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
        })
        await initProject({ chooseBoard: async () => board, now: Date.now(), projectDir })
      })

      it('is ok for its store', async () => {
        const checkResult = await checkStore({ projectDir })
        expect(checkResult.state).toBe(CheckState.Ok)
      })

      it('passes on the error the integrity check threw', async () => {
        spyOn(Db, 'checkStoreIntegrity').mockImplementationOnce(() => {
          throw new Error('database disk image is malformed')
        })

        const checkResult = await checkStore({ projectDir })

        expect(checkResult.fix).toMatchInlineSnapshot(`
          "Restore .kannwas/project.db from a backup.
          database disk image is malformed"
        `)
      })
    })

    it('fails for a file that is no database', async () => {
      await Bun.write(locateStore(projectDir), 'not a database')

      const checkResult = await checkStore({ projectDir })

      expect(checkResult.state).toBe(CheckState.Failed)
    })
  })
})
