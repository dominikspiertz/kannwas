import { describe, expect, it } from 'bun:test'
import { RunOutcome, TicketStatus } from '../../../db'
import { holdJudgment, judgeVerdict } from './judge-verdict-service'
import type { JudgeVerdictInput } from './judge-verdict-service.types'
import { VerdictKind, VerdictState } from './verdict.types'
import type { Verdict } from './verdict-schema.types'

const stages = [
  { id: 'doing', label: 'Doing' },
  { id: 'test', label: 'Test' },
  { id: 'style', label: 'Style' },
]
const maxReworks = 2
const reason = 'Because.'

const createVerdict = (overrides: Partial<Verdict> = {}): Verdict => ({
  reason,
  report: 'Report.',
  routeTo: undefined,
  verdict: VerdictKind.Pass,
  ...overrides,
})

const judge = (verdict: Verdict, overrides: Partial<JudgeVerdictInput> = {}) =>
  judgeVerdict({
    maxReworks,
    parseVerdictResult: { state: VerdictState.Found, verdict },
    reworkCount: 0,
    stageId: 'test',
    stages,
    ...overrides,
  })

describe('judge-verdict-service', () => {
  describe('judgeVerdict', () => {
    describe('a pass', () => {
      it('goes one stage on', () => {
        const judgment = judge(createVerdict())

        expect(judgment).toMatchObject({
          outcome: RunOutcome.Advanced,
          stage: { id: 'style' },
          ticketStatus: TicketStatus.None,
        })
      })

      it('goes where the agent routes it, over a stage', () => {
        const judgment = judge(createVerdict({ routeTo: 'doing' }))
        expect(judgment.stage).toEqual({ id: 'doing', label: 'Doing' })
      })

      it('waits for a person after the last stage', () => {
        const judgment = judge(createVerdict(), { stageId: 'style' })
        expect(judgment.ticketStatus).toBe(TicketStatus.AwaitingHuman)
      })

      it('does not count a rework', () => {
        const judgment = judge(createVerdict(), { reworkCount: 1 })
        expect(judgment.reworkCount).toBe(1)
      })
    })

    describe('a rework', () => {
      const rework = createVerdict({ verdict: VerdictKind.Rework })

      it('goes one stage back and counts', () => {
        const judgment = judge(rework)

        expect(judgment).toMatchObject({
          outcome: RunOutcome.Reworked,
          reworkCount: 1,
          stage: { id: 'doing' },
          ticketStatus: TicketStatus.None,
        })
      })

      it('goes where the agent routes it', () => {
        const judgment = judge({ ...rework, routeTo: 'style' })
        expect(judgment.stage?.id).toBe('style')
      })

      it('waits for a person when there is no stage before', () => {
        const judgment = judge(rework, { stageId: 'doing' })
        expect(judgment.ticketStatus).toBe(TicketStatus.AwaitingHuman)
      })

      it('hands the ticket to a person past the cap', () => {
        const judgment = judge(rework, { reworkCount: maxReworks })

        expect(judgment).toMatchObject({
          reworkCount: maxReworks + 1,
          ticketStatus: TicketStatus.AwaitingHuman,
        })
      })

      it('still goes back at the last rework the cap allows', () => {
        const judgment = judge(rework, { reworkCount: maxReworks - 1 })
        expect(judgment.stage?.id).toBe('doing')
      })

      it('keeps the ticket in its stage past the cap', () => {
        const judgment = judge(rework, { reworkCount: maxReworks })
        expect(judgment.stage).toBeUndefined()
      })

      it('says why a person decides', () => {
        const judgment = judge(rework, { reworkCount: maxReworks })
        expect(judgment.reason).toContain(`more than ${maxReworks} times`)
      })
    })

    describe.each([
      ['a blocked ticket', VerdictKind.Blocked, TicketStatus.BlockedExternal],
      ['a question', VerdictKind.Question, TicketStatus.AwaitingHuman],
    ])('%s', (_description, kind, ticketStatus) => {
      it('waits in its stage', () => {
        const judgment = judge(createVerdict({ verdict: kind }))

        expect(judgment).toMatchObject({
          outcome: RunOutcome.Halted,
          stage: undefined,
          ticketStatus,
        })
      })

      it('waits in the stage the agent routes it to, without counting a rework', () => {
        const judgment = judge(createVerdict({ routeTo: 'doing', verdict: kind }))

        expect(judgment).toMatchObject({
          outcome: RunOutcome.Halted,
          reworkCount: 0,
          stage: { id: 'doing' },
          ticketStatus,
        })
      })
    })

    describe('an inconclusive end', () => {
      it.each([
        ['a missing verdict', { state: VerdictState.Missing }],
        ['an invalid verdict', { message: 'reason: required', state: VerdictState.Invalid }],
      ] as const)('halts the run on %s', (_description, parseVerdictResult) => {
        const judgment = judgeVerdict({
          maxReworks,
          parseVerdictResult,
          reworkCount: 0,
          stageId: 'test',
          stages,
        })

        expect(judgment).toMatchObject({
          outcome: RunOutcome.Halted,
          ticketStatus: TicketStatus.AwaitingHuman,
          verdict: undefined,
        })
      })

      it.each([
        ['the route is the stage it is in', createVerdict({ routeTo: 'test' }), {}],
        ['the route is no stage', createVerdict({ routeTo: 'deploy' }), {}],
        ['its stage is no longer in the pipeline', createVerdict(), { stageId: 'removed' }],
      ])('halts the run when %s', (_description, verdict, overrides) => {
        const judgment = judge(verdict, overrides)

        expect(judgment).toMatchObject({
          outcome: RunOutcome.Halted,
          ticketStatus: TicketStatus.AwaitingHuman,
        })
      })
    })

    describe('a verdict kind outside the schema', () => {
      it('hands back a value outside the known set unchanged', () => {
        const foreignInput = 'foreign' as never

        const foreignResult = judge(createVerdict({ verdict: foreignInput }))

        expect(foreignResult).toBe(foreignInput)
      })
    })
  })

  describe('holdJudgment', () => {
    it('keeps the ticket in its stage and holds it for a person when the judgment moved it', () => {
      const judgment = holdJudgment(judge(createVerdict()))

      expect(judgment).toMatchObject({
        stage: undefined,
        ticketStatus: TicketStatus.AwaitingHuman,
      })
    })

    it('leaves a judgment that moves nothing as it is', () => {
      const blockedJudgment = judge(createVerdict({ verdict: VerdictKind.Blocked }))

      const heldJudgment = holdJudgment(blockedJudgment)

      expect(heldJudgment).toBe(blockedJudgment)
    })
  })
})
