import { describe, expect, it } from 'bun:test'
import { backlogMdBoard } from './backlog-md-client'

describe('backlog-md-client', () => {
  describe('backlogMdBoard', () => {
    it('names itself as the config does', () => {
      expect(backlogMdBoard.name).toBe('backlog-md')
    })

    it('runs through the backlog executable', () => {
      expect(backlogMdBoard.tool?.executable).toBe('backlog')
    })
  })
})
