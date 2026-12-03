import { describe, expect, it } from 'bun:test'
import { statsCommandSchema } from './stats-command-schema'

const sevenDaysMs = 604_800_000
const sevenDays = 7

describe('stats-command-schema', () => {
  describe('statsCommandSchema', () => {
    it('accepts no filter', () => {
      const { data } = statsCommandSchema.safeParse({})
      expect(data).toEqual({ all: false, json: false })
    })

    it('takes every filter as given', () => {
      const { data } = statsCommandSchema.safeParse({
        agent: 'coder',
        definition: 'abc',
        stage: 'doing',
        ticket: 'TASK-1',
      })

      expect(data).toEqual({
        agent: 'coder',
        all: false,
        definition: 'abc',
        json: false,
        stage: 'doing',
        ticket: 'TASK-1',
      })
    })

    it('refuses --all together with --since', () => {
      const { error } = statsCommandSchema.safeParse({ all: true, since: '7d' })
      const message = error?.issues[0]?.message

      expect(message).toBe('--all and --since cannot be given together: --all has no time window.')
    })

    it('turns the duration of since into milliseconds', () => {
      const { data } = statsCommandSchema.safeParse({ since: '7d' })
      const since = data?.since

      expect(since).toBe(sevenDaysMs)
    })

    it('refuses a since without a unit, also when the parser read it as a number', () => {
      const { error } = statsCommandSchema.safeParse({ since: sevenDays })
      const message = error?.issues[0]?.message

      expect(message).toBe('"7" has no unit. Write 15m, 2h or 30s.')
    })
  })
})
