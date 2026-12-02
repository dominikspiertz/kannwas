import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { backlogMdBoard } from './backlog-md-client'
import type { BacklogMdTask } from './backlog-md-task-service.types'
import { createTestBacklogMdTask, createTestBoardTicket } from './board.fixtures'
import { BoardProblem } from './board.types'
import * as ToolClient from './tool-client'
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

    it('lists the tasks through the executable, run in the project directory', async () => {
      const runTool = spyOn(ToolClient, 'runTool')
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
      spyOn(ToolClient, 'runTool').mockResolvedValueOnce({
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
      [
        'an executable that cannot start',
        { hasRun: false, message: 'spawn failed' },
        'spawn failed',
      ],
      [
        'an executable that fails',
        { exitCode: 1, hasRun: true, stderr: 'broken\n', stdout: '' },
        'broken',
      ],
      [
        'an executable that fails without a message',
        { exitCode: 2, hasRun: true, stderr: '', stdout: '' },
        'exit code 2',
      ],
      [
        'output that is not a task list',
        { exitCode: 0, hasRun: true, stderr: '', stdout: 'No Backlog.md project found.' },
        'printed something else than expected',
      ],
    ])('treats %s as a broken tool', async (_, run, expectedMessage) => {
      spyOn(ToolClient, 'runTool').mockResolvedValueOnce(run)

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

  describe('backlogMdBoard.updateTicket', () => {
    const projectDir = '/project'
    const ranTool: RunToolResult = { exitCode: 0, hasRun: true, stderr: '', stdout: '' }

    it('moves the ticket and leaves the comment in one edit, run in the project directory', async () => {
      const runTool = spyOn(ToolClient, 'runTool').mockResolvedValueOnce(ranTool)

      await backlogMdBoard.updateTicket(projectDir, {
        author: 'GLaDOS',
        comment: 'Report.',
        id: 'TASK-7',
        status: 'Test',
      })

      expect(runTool).toHaveBeenCalledWith({
        args: [
          'task',
          'edit',
          'TASK-7',
          '--status',
          'Test',
          '--comment',
          'Report.',
          '--comment-author',
          'GLaDOS',
        ],
        executable: 'backlog',
        projectDir,
      })
    })

    it('signs the comment with the author it is given', async () => {
      const runTool = spyOn(ToolClient, 'runTool').mockResolvedValueOnce(ranTool)

      await backlogMdBoard.updateTicket(projectDir, {
        author: 'GLaDOS',
        comment: 'Report.',
        id: 'TASK-7',
      })

      expect(runTool).toHaveBeenCalledWith(
        expect.objectContaining({
          args: expect.arrayContaining(['--comment-author', 'GLaDOS']),
        })
      )
    })

    it('leaves the column alone when no status is given', async () => {
      const runTool = spyOn(ToolClient, 'runTool').mockResolvedValueOnce(ranTool)

      await backlogMdBoard.updateTicket(projectDir, {
        author: 'GLaDOS',
        comment: 'Report.',
        id: 'TASK-7',
      })

      expect(runTool).toHaveBeenCalledWith(
        expect.objectContaining({ args: expect.not.arrayContaining(['--status']) })
      )
    })

    it('turns a standalone separator of the report into a rule, which the comment reserves', async () => {
      const runTool = spyOn(ToolClient, 'runTool').mockResolvedValueOnce(ranTool)

      const [separator, rule] = ['---', '***']

      await backlogMdBoard.updateTicket(projectDir, {
        author: 'GLaDOS',
        comment: `First\n${separator}\nSecond`,
        id: 'TASK-7',
      })

      expect(runTool).toHaveBeenCalledWith(
        expect.objectContaining({ args: expect.arrayContaining([`First\n${rule}\nSecond`]) })
      )
    })

    it('throws when the executable refuses the change', async () => {
      spyOn(ToolClient, 'runTool').mockResolvedValueOnce({
        ...ranTool,
        exitCode: 1,
        stderr: 'Unknown status "Nowhere"\n',
      })

      const writeRefusedChange = () =>
        backlogMdBoard.updateTicket(projectDir, {
          author: 'GLaDOS',
          comment: 'Report.',
          id: 'TASK-7',
          status: 'Nowhere',
        })

      await expect(writeRefusedChange()).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: expect.objectContaining({ problem: BoardProblem.ToolBroken }),
        })
      )
    })
  })
})
