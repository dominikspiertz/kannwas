import { describe, expect, it } from 'bun:test'
import { BoardName } from './board.types'
import { findBoardByName, listBoards } from './registry-service'

describe('registry-service', () => {
  describe('listBoards', () => {
    it('lists the boards Kannwas can drive by the name the config uses', () => {
      const boardNames = listBoards().map(({ name }) => name)
      expect(boardNames).toEqual(Object.values(BoardName))
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findBoardByName', () => {
    it('finds the board the config names', () => {
      const [listedBoard] = listBoards()
      const boardByName = findBoardByName(BoardName.BacklogMd)

      expect(boardByName).toBe(listedBoard)
    })

    it('finds nothing for a name no board has', () => {
      const boardByName = findBoardByName('unknown' as never)
      expect(boardByName).toBeUndefined()
    })
  })
})
