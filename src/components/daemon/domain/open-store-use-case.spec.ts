import { describe, expect, it, spyOn } from 'bun:test'
import * as Definition from '../../definition'
import { openStore } from './open-store-use-case'

describe('open-store-use-case', () => {
  describe('openStore', () => {
    it('hands back a value outside the known set unchanged', async () => {
      const foreignInput = { state: 'foreign' } as never
      spyOn(Definition, 'inspectStore').mockResolvedValueOnce(foreignInput)

      const foreignResult = await openStore('/project')

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
