import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { backlogMdBoard } from './backlog-md-client'
import type { BacklogMdTask } from './backlog-md-task-service.types'
import { createTestBacklogMdTask, createTestBoardTicket } from './board.fixtures'
import { BoardProblem } from './board.types'
import * as toolClient from './tool-client'
import type { RunToolResult } from './tool-client.types'

const createTaskListOutput = (tasks: BacklogMdTask[]) =>
  JSON.stringify({ kind: 'task-list', schemaVersion: 1, tasks })

describe('backlog-md-client', () => {
  describe('backlogMdBoard', () => {
    it('names itself as the config does', () => {
      expect(backlogMdBoard.name).toBe('backlog-md')
    })

    it('runs through the backlog executable', () => {
      expect(backlogMdBoard.tool?.executable).toBe('backlog')
    })
  })

  describe('backlogMdBoard.snapshot', () => {
    let projectDir: FilePath

    beforeEach(async () => {
      projectDir = createTempDir()
      await Bun.write(`${projectDir}/backlog/config.yml`, 'statuses: ["To Do", "Done"]\n')
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('lists the tasks through the program, run in the project directory', async () => {
      const runTool = spyOn(toolClient, 'runTool')
      runTool.mockResolvedValueOnce({
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: createTaskListOutput([]),
      })

      await backlogMdBoard.snapshot(projectDir)

      expect(runTool).toHaveBeenCalledWith({
        args: ['task', 'list', '--json'],
        executable: 'backlog',
        projectDir,
      })
    })

    it('returns the tickets of the task list', async () => {
      const task = createTestBacklogMdTask()
      spyOn(toolClient, 'runTool').mockResolvedValueOnce({
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: createTaskListOutput([task]),
      })

      const tickets = await backlogMdBoard.snapshot(projectDir)

      expect(tickets).toEqual([
        createTestBoardTicket({ id: task.id, status: task.status, title: task.title }),
      ])
    })

    it.each<[string, RunToolResult, string]>([
      ['a program that cannot start', { hasRun: false, message: 'spawn failed' }, 'spawn failed'],
      [
        'a program that fails',
        { exitCode: 1, hasRun: true, stderr: 'broken\n', stdout: '' },
        'broken',
      ],
      [
        'a program that fails without a message',
        { exitCode: 2, hasRun: true, stderr: '', stdout: '' },
        'exit code 2',
      ],
      [
        'output that is not a task list',
        { exitCode: 0, hasRun: true, stderr: '', stdout: 'No Backlog.md project found.' },
        'printed something else than expected',
      ],
    ])('treats %s as a broken tool', async (_, run, expectedMessage) => {
      spyOn(toolClient, 'runTool').mockResolvedValueOnce(run)

      const snapshot = backlogMdBoard.snapshot(projectDir)

      await expect(snapshot).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: expect.objectContaining({
            message: expect.stringContaining(expectedMessage),
            problem: BoardProblem.ToolBroken,
          }),
        })
      )
    })
  })
})
