import { RunOutcome, TicketStatus } from '../../../db'
import type {
  InconclusiveJudgmentInput,
  JudgeFoundVerdictInput,
  JudgeVerdictInput,
} from './judge-verdict-service.types'
import type { VerdictJudgment } from './verdict.types'
import { VerdictKind, VerdictState } from './verdict.types'

const createInconclusiveJudgment = ({
  reason,
  reworkCount,
  verdict,
}: InconclusiveJudgmentInput): VerdictJudgment => ({
  outcome: RunOutcome.Halted,
  reason,
  reworkCount,
  ticketStatus: TicketStatus.AwaitingHuman,
  verdict,
})

// A ticket with no stage to go to waits for a person; one with a stage is free to run there.
const judgeMove = (stage: VerdictJudgment['stage']) => ({
  stage,
  ticketStatus: stage ? TicketStatus.None : TicketStatus.AwaitingHuman,
})

const judgePass = ({
  reworkCount,
  routedStage,
  stageIndex,
  stages,
  verdict,
}: JudgeFoundVerdictInput): VerdictJudgment => ({
  ...judgeMove(routedStage ?? stages[stageIndex + 1]),
  outcome: RunOutcome.Advanced,
  reason: verdict.reason,
  reworkCount,
  verdict,
})

const judgeRework = ({
  maxReworks,
  reworkCount,
  routedStage,
  stageIndex,
  stages,
  verdict,
}: JudgeFoundVerdictInput): VerdictJudgment => {
  const nextReworkCount = reworkCount + 1
  const base = { outcome: RunOutcome.Reworked, reworkCount: nextReworkCount, verdict }

  if (nextReworkCount > maxReworks) {
    return {
      ...base,
      reason: `${verdict.reason} The ticket was reworked more than ${maxReworks} times, so a person decides.`,
      ticketStatus: TicketStatus.AwaitingHuman,
    }
  }

  return {
    ...judgeMove(routedStage ?? stages[stageIndex - 1]),
    ...base,
    reason: verdict.reason,
  }
}

// A hold keeps the ticket in its stage; the agent asked for a person or for the world to change.
const judgeHold = (
  { reworkCount, verdict }: JudgeFoundVerdictInput,
  ticketStatus: VerdictJudgment['ticketStatus']
): VerdictJudgment => ({
  outcome: RunOutcome.Halted,
  reason: verdict.reason,
  reworkCount,
  ticketStatus,
  verdict,
})

const judgeFoundVerdict = (input: JudgeFoundVerdictInput): VerdictJudgment => {
  const { verdict } = input

  switch (verdict.verdict) {
    case VerdictKind.Pass:
      return judgePass(input)
    case VerdictKind.Rework:
      return judgeRework(input)
    case VerdictKind.Blocked:
      return judgeHold(input, TicketStatus.BlockedExternal)
    case VerdictKind.Question:
      return judgeHold(input, TicketStatus.AwaitingHuman)
    default:
      return verdict.verdict satisfies never
  }
}

/**
 * The judgment of a run whose move to another stage was not written, because a person changed the
 * ticket on the board meanwhile: the ticket stays in its stage and waits for a person. A judgment
 * that moves nothing stays as it is.
 */
export const holdJudgment = (judgment: VerdictJudgment): VerdictJudgment =>
  judgment.stage
    ? { ...judgment, stage: undefined, ticketStatus: TicketStatus.AwaitingHuman }
    : judgment

/**
 * What a run's verdict does to its ticket. The daemon records the flow and does not police it: the
 * agent names the stage, and the only check is that it is one. Without a `route_to` a pass goes one
 * stage on and a rework one back. A move to an earlier stage is a rework only when the agent says so,
 * and a rework past the cap hands the ticket to a person instead of back to a stage. A verdict that
 * is missing, invalid or names no stage is inconclusive: the ticket waits for a person.
 */
export const judgeVerdict = ({
  maxReworks,
  parseVerdictResult,
  reworkCount,
  stageId,
  stages,
}: JudgeVerdictInput): VerdictJudgment => {
  if (parseVerdictResult.state === VerdictState.Missing) {
    return createInconclusiveJudgment({
      reason: 'The agent ended without a verdict block.',
      reworkCount,
    })
  }

  if (parseVerdictResult.state === VerdictState.Invalid) {
    return createInconclusiveJudgment({
      reason: `The verdict block does not hold up: ${parseVerdictResult.message}`,
      reworkCount,
    })
  }

  const { verdict } = parseVerdictResult
  const { routeTo } = verdict
  const routedStage = stages.find(({ id }) => id === routeTo)
  const stageIndex = stages.findIndex(({ id }) => id === stageId)

  // A definition adopted while the run worked may have taken the stage out; there is no next or
  // previous one to name then.
  if (stageIndex === -1) {
    return createInconclusiveJudgment({
      reason: `The stage "${stageId}" is no longer in the pipeline, so a person decides.`,
      reworkCount,
      verdict,
    })
  }

  if (routeTo && (!routedStage || routeTo === stageId)) {
    return createInconclusiveJudgment({
      reason: `The agent routed the ticket to "${routeTo}", which is not another stage of the pipeline.`,
      reworkCount,
      verdict,
    })
  }

  return judgeFoundVerdict({
    maxReworks,
    reworkCount,
    routedStage,
    stageIndex,
    stages,
    verdict,
  })
}
