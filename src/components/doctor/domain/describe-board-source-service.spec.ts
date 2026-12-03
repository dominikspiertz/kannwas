import { describe, expect, it } from 'bun:test'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { BoardSourceState } from '../../board'
import { describeBoardSource } from './describe-board-source-service'
import { CheckState } from './doctor.types'

describe('describe-board-source-service', () => {
  describe('describeBoardSource', () => {
    const boardName = 'backlog-md'

    it('is ok and lists the statuses of a board that is found', () => {
      const checkResult = describeBoardSource(boardName, {
        state: BoardSourceState.Found,
        statuses: ['To Do', 'Done'],
      })

      expect(checkResult).toEqual({
        state: CheckState.Ok,
        summary: 'backlog-md is found with the statuses To Do, Done.',
      })
    })

    it('fails with the hint of a board that is missing', () => {
      const checkResult = describeBoardSource(boardName, {
        hint: 'Run "backlog init" first.',
        state: BoardSourceState.Missing,
      })

      expect(checkResult).toEqual({
        state: CheckState.Failed,
        summary: 'Kannwas cannot find backlog-md in this directory. Run "backlog init" first.',
      })
    })

    it('fails with the message of a board that cannot be read', () => {
      const checkResult = describeBoardSource(boardName, {
        message: 'the config is not YAML',
        state: BoardSourceState.Invalid,
      })

      expect(checkResult).toEqual({
        state: CheckState.Failed,
        summary: 'Kannwas cannot read backlog-md in this directory: the config is not YAML',
      })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = describeBoardSource(boardName, foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
