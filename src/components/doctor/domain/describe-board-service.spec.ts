import { describe, expect, it } from 'bun:test'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { describeBoardNotFound } from './describe-board-service'
import { CheckState } from './doctor.types'
import { ConfiguredBoardState } from './find-configured-board-use-case.types'

describe('describe-board-service', () => {
  describe('describeBoardNotFound', () => {
    it('skips while the config does not load', () => {
      const checkResult = describeBoardNotFound({ state: ConfiguredBoardState.ConfigUnusable })
      expect(checkResult).toMatchObject({ state: CheckState.Skipped })
    })

    it('fails and names a board that Kannwas cannot drive', () => {
      const checkResult = describeBoardNotFound({
        boardName: 'jira',
        state: ConfiguredBoardState.Unknown,
      })

      expect(checkResult).toEqual({
        state: CheckState.Failed,
        summary: 'The config names the board "jira", which Kannwas cannot drive.',
      })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = describeBoardNotFound(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
