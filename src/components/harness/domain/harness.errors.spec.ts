import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { AgentRunError } from './harness.errors'
import { AgentRunProblem, HarnessId } from './harness.types'

describe('harness.errors', () => {
  describe('AgentRunError', () => {
    it('lists the known harnesses for one nobody knows', () => {
      const { message } = new AgentRunError({
        harnessId: 'nope',
        known: ['claude-code', 'opencode'],
        problem: AgentRunProblem.UnknownHarness,
      })

      expect(message).toBe('No harness is called "nope". Known harnesses: claude-code, opencode.')
    })

    it('names the executable that is missing', () => {
      const { message } = new AgentRunError({
        command: 'opencode',
        harnessId: HarnessId.Opencode,
        problem: AgentRunProblem.HarnessUnavailable,
      })

      expect(message).toBe(
        '"opencode" needs the executable "opencode", but it is not installed or not on your PATH.'
      )
    })

    it('says what a harness offers instead of an option it does not have', () => {
      const { message } = new AgentRunError({
        configId: 'model',
        harnessId: HarnessId.Opencode,
        offered: ['a', 'b'],
        problem: AgentRunProblem.OptionUnavailable,
        value: 'z',
      })

      expect(message).toBe('"opencode" offers no model "z". It offers: a, b.')
    })

    it('says so when a harness offers nothing', () => {
      const { message } = new AgentRunError({
        configId: 'model',
        harnessId: HarnessId.Opencode,
        offered: [],
        problem: AgentRunProblem.OptionUnavailable,
        value: 'z',
      })

      expect(message).toContain('It offers: nothing.')
    })

    it('is an operational AppError named after the problem', () => {
      const error = new AgentRunError({
        command: 'x',
        harnessId: HarnessId.Opencode,
        problem: AgentRunProblem.HarnessUnavailable,
      })

      expect(error).toMatchObject({ isCatastrophic: false, name: 'agent-harness-unavailable' })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = AgentRunError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new AgentRunError({
        command: 'x',
        harnessId: HarnessId.Opencode,
        problem: AgentRunProblem.HarnessUnavailable,
      })

      expect(error).toBeInstanceOf(AppError)
    })

    it('keeps its cause', () => {
      const cause = new Error('ENOENT')

      const error = new AgentRunError(
        {
          command: 'x',
          harnessId: HarnessId.Opencode,
          problem: AgentRunProblem.HarnessUnavailable,
        },
        { cause }
      )

      expect(error.cause).toBe(cause)
    })
  })
})
