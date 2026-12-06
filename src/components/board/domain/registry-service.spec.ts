import { describe, expect, it } from 'bun:test'
import { findBoardByName, listBoards } from './registry-service'

describe('registry-service', () => {
  describe('listBoards', () => {
    it('lists the boards Kannwas can drive by the name the config uses', () => {
      const boardNames = listBoards().map(({ name }) => name)
      expect(boardNames).toEqual(['backlog-md'])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findBoardByName', () => {
    it('finds the board the config names', () => {
      const [listedBoard] = listBoards()
      const boardByName = findBoardByName(listedBoard?.name ?? '')

      expect(boardByName).toBe(listedBoard)
    })

    it('finds nothing for a name no board has', () => {
      const boardByName = findBoardByName('jira')
      expect(boardByName).toBeUndefined()
    })
  })
})
