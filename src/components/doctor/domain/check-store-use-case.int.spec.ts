import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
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

    it('is ok for the store of an initialized project', async () => {
      const board = createTestBoard({
        source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
      })
      await initProject({ chooseBoard: async () => board, now: Date.now(), projectDir })

      const checkResult = await checkStore({ projectDir })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('fails for a file that is no database', async () => {
      await Bun.write(locateStore(projectDir), 'not a database')

      const checkResult = await checkStore({ projectDir })

      expect(checkResult.state).toBe(CheckState.Failed)
    })
  })
})
