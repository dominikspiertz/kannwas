import { describe, expect, it, spyOn } from 'bun:test'
import { BoardUnavailableError } from './board.errors'
import { createTestBoard } from './board.fixtures'
import type { Board } from './board.types'
import * as registryService from './registry-service'
import { requireBoardByName } from './require-board-by-name-use-case'

describe('require-board-by-name-use-case', () => {
  describe('requireBoardByName', () => {
    const projectDir = '/project'

    const findBoardAs = (board: Board | undefined) =>
      // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
      spyOn(registryService, 'findBoardByName').mockReturnValueOnce(board)

    it('returns the board the name belongs to', async () => {
      const board = createTestBoard()
      findBoardAs(board)

      const requiredBoard = await requireBoardByName({ name: board.name, projectDir })

      expect(requiredBoard).toBe(board)
    })

    it('refuses a name no board has', async () => {
      findBoardAs(undefined)

      const requireUnknownBoard = requireBoardByName({ name: 'unknown', projectDir })

      await expect(requireUnknownBoard).rejects.toThrow(BoardUnavailableError)
    })
  })
})
