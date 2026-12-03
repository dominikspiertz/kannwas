import { describe, expect, it } from 'bun:test'
import { locateStore } from '../../../db'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { StoreState } from '../../definition'
import { describeIntegrity, describeUnusableStore } from './describe-store-service'
import { CheckState } from './doctor.types'

const storeLocation = locateStore('/project')

describe('describe-store-service', () => {
  describe('describeUnusableStore', () => {
    it('skips a store that does not exist yet', () => {
      const checkResult = describeUnusableStore({ state: StoreState.Missing, storeLocation })
      expect(checkResult).toEqual({ state: CheckState.Skipped, summary: 'There is no store yet.' })
    })

    it('warns about a store another process holds', () => {
      const checkResult = describeUnusableStore({
        cause: new Error('database is locked'),
        state: StoreState.Locked,
        storeLocation,
      })

      expect(checkResult).toMatchObject({ state: CheckState.Warning })
    })

    it('fails for a store that cannot be read, with the reason and a backup as the fix', () => {
      const checkResult = describeUnusableStore({
        cause: new Error('file is not a database'),
        state: StoreState.Unreadable,
        storeLocation,
      })

      expect(checkResult).toEqual({
        fix: 'Restore .kannwas/project.db from a backup.',
        state: CheckState.Failed,
        summary: 'Kannwas cannot read its store: file is not a database.',
      })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = describeUnusableStore(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })
  })

  describe('describeIntegrity', () => {
    it('is ok when SQLite found nothing wrong', () => {
      const checkResult = describeIntegrity([])
      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('fails with a backup and the first lines of what SQLite found as the fix', () => {
      const findingLines = ['a', 'b', 'c', 'd', 'e', 'f']

      const checkResult = describeIntegrity([findingLines.join('\n')])

      expect(checkResult).toMatchInlineSnapshot(`
        {
          "fix": 
        "Restore .kannwas/project.db from a backup.
        a
        b
        c
        d
        e"
        ,
          "state": "failed",
          "summary": "The store is damaged.",
        }
      `)
    })
  })
})
