import { describe, expect, it, spyOn } from 'bun:test'
import { createTestBoard } from './board.fixtures'
import { BoardSourceState } from './board.types'
import { inspectBoards } from './inspect-boards-use-case'
import * as RegistryService from './registry-service'

describe('inspect-boards-use-case', () => {
  describe('inspectBoards', () => {
    it('pairs every board with what it finds in the directory, in the given order', async () => {
      const foundBoard = createTestBoard({ name: 'found' })
      const emptyBoard = createTestBoard({
        name: 'empty',
        source: { hint: 'Run init.', state: BoardSourceState.Missing },
      })

      spyOn(RegistryService, 'listBoards').mockReturnValueOnce([emptyBoard, foundBoard])

      const inspectedBoards = await inspectBoards({ projectDir: '/project' })

      expect(inspectedBoards).toEqual([
        { board: emptyBoard, source: { hint: 'Run init.', state: BoardSourceState.Missing } },
        {
          board: foundBoard,
          source: { state: BoardSourceState.Found, statuses: ['To Do', 'In Progress', 'Done'] },
        },
      ])
    })
  })
})
