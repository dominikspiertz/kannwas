import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { initProject } from '../../definition'
import * as ConfigFileClient from '../../definition/domain/config-file-client'
import { CheckState, DoctorArea } from './doctor.types'
import { runDoctor } from './run-doctor-use-case'

describe('run-doctor-use-case', () => {
  let now: number
  let projectDir: FilePath

  beforeEach(() => {
    now = freezeClock()
    projectDir = createTempDir()
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('runDoctor', () => {
    it('checks a directory with nothing in it as failed and skips what depends on it', async () => {
      const checkedResults = await runDoctor({ projectDir })

      expect(checkedResults).toMatchObject([
        { id: 'project', state: CheckState.Failed },
        { id: 'store', state: CheckState.Skipped },
        { id: 'agent-files', state: CheckState.Skipped },
        { id: 'harnesses', state: CheckState.Skipped },
        { id: 'board-tool', state: CheckState.Skipped },
        { id: 'board-source', state: CheckState.Skipped },
      ])
    })

    it('names the project folder in the summary of the project check', async () => {
      const checkedResults = await runDoctor({ area: DoctorArea.Project, projectDir })

      expect(checkedResults[0]?.summary).toStartWith(`${projectDir}: `)
    })

    it('runs only the checks of the area it is given', async () => {
      const checkedResults = await runDoctor({ area: DoctorArea.Agents, projectDir })

      expect(checkedResults).toMatchObject([
        { id: 'agent-files', state: CheckState.Skipped },
        { id: 'harnesses', state: CheckState.Skipped },
      ])
    })

    it('runs only the board checks for the area board', async () => {
      const checkedResults = await runDoctor({ area: DoctorArea.Board, projectDir })

      expect(checkedResults).toMatchObject([
        { id: 'board-tool', state: CheckState.Skipped },
        { id: 'board-source', state: CheckState.Skipped },
      ])
    })

    it('reports every check that throws as failed', async () => {
      const board = createTestBoard({
        source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
      })
      await initProject({ chooseBoard: async () => board, now, projectDir })
      // A file that cannot be read is no state a test can build for every user, root included.
      // Both checks of the area read the config files.
      spyOn(ConfigFileClient, 'readConfigFiles')
        .mockRejectedValueOnce(new Error('EACCES: permission denied'))
        .mockRejectedValueOnce(new Error('EACCES: permission denied'))

      const checkedResults = await runDoctor({ area: DoctorArea.Agents, projectDir })

      expect(checkedResults).toMatchObject([
        {
          id: 'agent-files',
          state: CheckState.Failed,
          summary: 'The check could not run: EACCES: permission denied',
        },
        {
          id: 'harnesses',
          state: CheckState.Failed,
          summary: 'The check could not run: EACCES: permission denied',
        },
      ])
    })

    it('checks an initialized project as ok', async () => {
      const board = createTestBoard({
        source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
      })
      await initProject({ chooseBoard: async () => board, now, projectDir })

      const checkedResults = await runDoctor({ area: DoctorArea.Project, projectDir })

      expect(checkedResults).toMatchObject([
        { id: 'project', state: CheckState.Ok },
        { id: 'store', state: CheckState.Ok },
      ])
    })
  })

  describe('runDoctor with no harness on the PATH', () => {
    beforeEach(() => {
      spyOn(Bun, 'which').mockReturnValue(null)
    })

    it('fails the harness that init listed when none was installed', async () => {
      const board = createTestBoard({
        source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
      })
      await initProject({ chooseBoard: async () => board, now, projectDir })

      const checkedResults = await runDoctor({ area: DoctorArea.Agents, projectDir })

      expect(checkedResults).toMatchObject([
        { id: 'agent-files', state: CheckState.Ok },
        {
          fix: 'Install "claude-agent-acp" and put it on your PATH, for the agents on claude-code.',
          id: 'harnesses',
          state: CheckState.Failed,
        },
      ])
    })
  })
})
