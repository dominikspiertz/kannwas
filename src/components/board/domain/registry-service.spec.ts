import { describe, expect, it } from 'bun:test'
import { listBoards } from './registry-service'

describe('registry-service', () => {
  describe('listBoards', () => {
    it('lists the boards Kannwas can drive by the name the config uses', () => {
      const boardNames = listBoards().map(({ name }) => name)
      expect(boardNames).toEqual(['backlog-md'])
    })
  })
})
