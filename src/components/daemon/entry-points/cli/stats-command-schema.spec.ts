import { describe, expect, it } from 'bun:test'
import { RunOutcome } from '../../../../db'
import { StatsEventKind, StatsView } from '../../domain/stats.types'
import { statsCommandSchema } from './stats-command-schema'

const sevenDaysMs = 604_800_000
const sevenDays = 7
const listLimit = 25
const tenRows = 10

describe('stats-command-schema', () => {
  describe('statsCommandSchema', () => {
    it('accepts no filter', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({})
      expect(statsCommandValues).toEqual({ all: false, json: false })
    })

    it('takes every filter as given', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({
        agent: 'coder',
        definition: 'abc',
        stage: 'doing',
        ticket: 'TASK-1',
      })

      expect(statsCommandValues).toEqual({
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
      const { data: statsCommandValues } = statsCommandSchema.safeParse({ since: '7d' })
      const since = statsCommandValues?.since

      expect(since).toBe(sevenDaysMs)
    })

    it('refuses a since without a unit, also when the parser read it as a number', () => {
      const { error } = statsCommandSchema.safeParse({ since: sevenDays })
      const message = error?.issues[0]?.message

      expect(message).toBe('"7" has no unit. Write 15m, 2h or 30s.')
    })

    it('accepts a view stats has', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({ view: StatsView.Runs })
      const view = statsCommandValues?.view

      expect(view).toBe(StatsView.Runs)
    })

    it('names the views stats has when the view is none of them', () => {
      const { error } = statsCommandSchema.safeParse({ view: 'nonsense' })
      const message = error?.issues[0]?.message

      expect(message).toBe('Stats has no view "nonsense". The views are: events, runs.')
    })

    it('accepts an outcome for the view runs', () => {
      const { success } = statsCommandSchema.safeParse({
        outcome: RunOutcome.Reworked,
        view: StatsView.Runs,
      })

      expect(success).toBe(true)
    })

    it('refuses an outcome without the view runs', () => {
      const { error } = statsCommandSchema.safeParse({ outcome: RunOutcome.Reworked })
      const message = error?.issues[0]?.message

      expect(message).toBe('--outcome applies to the view runs only.')
    })

    it('accepts a kind and a run for the view events', () => {
      const { success } = statsCommandSchema.safeParse({
        kind: StatsEventKind.ToolCall,
        run: 'run-1',
        view: StatsView.Events,
      })

      expect(success).toBe(true)
    })

    it('refuses a kind or a run without the view events', () => {
      const { error } = statsCommandSchema.safeParse({
        kind: StatsEventKind.ToolCall,
        view: StatsView.Runs,
      })
      const message = error?.issues[0]?.message

      expect(message).toBe('--kind and --run apply to the view events only.')
    })

    it('refuses a kind of event that has no line a person can read', () => {
      const { success } = statsCommandSchema.safeParse({ kind: 'message', view: StatsView.Events })
      expect(success).toBe(false)
    })

    it('takes a limit for a view that lists rows', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({
        limit: listLimit,
        view: StatsView.Events,
      })

      const limit = statsCommandValues?.limit

      expect(limit).toBe(listLimit)
    })

    it('refuses a limit without a view', () => {
      const { error } = statsCommandSchema.safeParse({ limit: listLimit })
      const message = error?.issues[0]?.message

      expect(message).toBe('--limit applies to the views runs and events only.')
    })

    it('refuses a limit that is not a positive whole number', () => {
      const { success } = statsCommandSchema.safeParse({ limit: 0, view: StatsView.Runs })
      expect(success).toBe(false)
    })

    it('refuses a run without the view events', () => {
      const { error } = statsCommandSchema.safeParse({ run: 'run-1', view: StatsView.Runs })
      const message = error?.issues[0]?.message

      expect(message).toBe('--kind and --run apply to the view events only.')
    })

    it('refuses an outcome for the view events', () => {
      const { error } = statsCommandSchema.safeParse({
        outcome: RunOutcome.Reworked,
        view: StatsView.Events,
      })
      const message = error?.issues[0]?.message

      expect(message).toBe('--outcome applies to the view runs only.')
    })

    it('refuses a kind without any view', () => {
      const { error } = statsCommandSchema.safeParse({ kind: StatsEventKind.Report })
      const message = error?.issues[0]?.message

      expect(message).toBe('--kind and --run apply to the view events only.')
    })

    it('accepts the kind report for the view events', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({
        kind: StatsEventKind.Report,
        view: StatsView.Events,
      })

      const kind = statsCommandValues?.kind

      expect(kind).toBe(StatsEventKind.Report)
    })

    it('takes a limit that arrives as text', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({
        limit: '10',
        view: StatsView.Runs,
      })

      const limit = statsCommandValues?.limit

      expect(limit).toBe(tenRows)
    })

    it('takes an id that arrives as a number back as text', () => {
      const { data: statsCommandValues } = statsCommandSchema.safeParse({
        run: 123,
        view: StatsView.Events,
      })

      const run = statsCommandValues?.run

      expect(run).toBe('123')
    })

    it('refuses a limit with a decimal', () => {
      const { success } = statsCommandSchema.safeParse({ limit: 1.5, view: StatsView.Runs })
      expect(success).toBe(false)
    })
  })
})
