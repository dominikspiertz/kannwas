import { describe, expect, it } from 'bun:test'
import { parseBacklogMdTaskList } from './backlog-md-task-service'
import type { BacklogMdTask } from './backlog-md-task-service.types'
import { BacklogMdTaskListState } from './backlog-md-task-service.types'
import { createTestBacklogMdTask, createTestBoardTicket } from './board.fixtures'

const createTaskListOutput = (tasks: BacklogMdTask[]) =>
  JSON.stringify({ kind: 'task-list', schemaVersion: 1, tasks })

describe('backlog-md-task-service', () => {
  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('parseBacklogMdTaskList', () => {
    it('reads the tickets of a task list', () => {
      const task = createTestBacklogMdTask({
        acceptanceCriteriaCompleted: 1,
        acceptanceCriteriaCount: 2,
        assignees: ['alice'],
        labels: ['api', 'ui'],
        status: 'In Progress',
      })
      const taskListOutput = createTaskListOutput([task, createTestBacklogMdTask()])

      const result = parseBacklogMdTaskList(taskListOutput)

      expect(result).toMatchObject({
        tickets: [
          {
            acceptanceCriteria: { checkedCount: 1, totalCount: 2 },
            assignees: ['alice'],
            id: task.id,
            labels: ['api', 'ui'],
            status: 'In Progress',
            title: task.title,
          },
          {},
        ],
      })
    })

    it('reads a task with the defaults as a plain ticket', () => {
      const task = createTestBacklogMdTask()

      const result = parseBacklogMdTaskList(createTaskListOutput([task]))

      expect(result).toEqual({
        state: BacklogMdTaskListState.Parsed,
        tickets: [createTestBoardTicket({ id: task.id, status: task.status, title: task.title })],
      })
    })

    it('drops the keys it does not read', () => {
      const taskListOutput = JSON.stringify({
        kind: 'task-list',
        schemaVersion: 1,
        tasks: [{ ...createTestBacklogMdTask(), isReady: true, ordinal: 1000 }],
      })

      const result = parseBacklogMdTaskList(taskListOutput)

      expect(result).toEqual({
        state: BacklogMdTaskListState.Parsed,
        tickets: [expect.not.objectContaining({ isReady: true, ordinal: 1000 })],
      })
    })

    it('reads an empty list', () => {
      const result = parseBacklogMdTaskList(createTaskListOutput([]))
      expect(result).toEqual({ state: BacklogMdTaskListState.Parsed, tickets: [] })
    })

    it.each([
      ['text that is not JSON', 'No Backlog.md project found.', 'output:'],
      ['another kind of output', '{"kind":"task-view","schemaVersion":1,"tasks":[]}', 'kind:'],
      [
        'another schema version',
        '{"kind":"task-list","schemaVersion":2,"tasks":[]}',
        'schemaVersion:',
      ],
      [
        'a task without an id',
        '{"kind":"task-list","schemaVersion":1,"tasks":[{}]}',
        'tasks[0].id:',
      ],
    ])('refuses %s', (_, text, expectedMessage) => {
      const result = parseBacklogMdTaskList(text)

      expect(result).toEqual({
        message: expect.stringContaining(expectedMessage),
        state: BacklogMdTaskListState.Invalid,
      })
    })
  })
})
