import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import { foreignValue } from '../../../../shared/utils/testing/foreign-value'
import * as InitProjectUseCase from '../../domain/init-project-use-case'
import { initCommand } from './init-command'

describe('init-command', () => {
  describe('initCommand', () => {
    let now: number

    beforeEach(() => {
      now = freezeClock()
    })

    afterEach(() => {
      restoreClock()
    })

    it('hands back a value outside the known set unchanged', async () => {
      const foreignInput = { state: foreignValue } as never
      spyOn(InitProjectUseCase, 'initProject').mockResolvedValueOnce(foreignInput)

      const foreignResult = await initCommand({ now, projectDir: '/project' })

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
