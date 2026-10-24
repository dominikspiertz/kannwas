import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { backlogMdBoard } from './backlog-md-client'
import { BoardProblem, BoardSourceState } from './board.types'

const configText = 'project_name: demo\nstatuses: ["Ready", "Doing"]\n'

describe('backlog-md-client', () => {
  describe('backlogMdBoard.inspectSource', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it.each([
      ['beside the tasks in backlog/', 'backlog/config.yml'],
      ['beside the tasks in a hidden .backlog/', '.backlog/config.yml'],
      ['in the project root', 'backlog.config.yml'],
    ])('finds the statuses of a config %s', async (_, configName) => {
      await Bun.write(`${projectDir}/${configName}`, configText)

      const result = await backlogMdBoard.inspectSource(projectDir)

      expect(result).toEqual({ state: BoardSourceState.Found, statuses: ['Ready', 'Doing'] })
    })

    it('reports a directory without a config as missing', async () => {
      const result = await backlogMdBoard.inspectSource(projectDir)

      expect(result).toEqual({
        hint: expect.stringContaining('backlog init'),
        state: BoardSourceState.Missing,
      })
    })

    it('reports a config without statuses as invalid and names the file', async () => {
      await Bun.write(`${projectDir}/backlog/config.yml`, 'project_name: demo\n')

      const result = await backlogMdBoard.inspectSource(projectDir)

      expect(result).toEqual({
        message: expect.stringContaining(`${projectDir}/backlog/config.yml: statuses`),
        state: BoardSourceState.Invalid,
      })
    })
  })

  describe('backlogMdBoard.snapshot', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('refuses a directory without a board before it runs anything', async () => {
      const snapshot = backlogMdBoard.snapshot(projectDir)

      await expect(snapshot).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: expect.objectContaining({ problem: BoardProblem.SourceMissing }),
        })
      )
    })

    it('refuses a config it cannot read', async () => {
      await Bun.write(`${projectDir}/backlog/config.yml`, 'project_name: demo\n')

      const snapshot = backlogMdBoard.snapshot(projectDir)

      await expect(snapshot).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: expect.objectContaining({ problem: BoardProblem.SourceInvalid }),
        })
      )
    })
  })
})
