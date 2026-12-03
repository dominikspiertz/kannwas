import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { AgentRunError } from './agent.errors'
import { AgentProviderId, AgentRunProblem } from './agent.types'

describe('agent.errors', () => {
  describe('AgentRunError', () => {
    it('lists the known harnesses for one nobody knows', () => {
      const { message } = new AgentRunError({
        known: ['claude-code', 'opencode'],
        problem: AgentRunProblem.UnknownProvider,
        provider: 'nope',
      })

      expect(message).toBe('No harness is called "nope". Known harnesses: claude-code, opencode.')
    })

    it('names the executable that is missing', () => {
      const { message } = new AgentRunError({
        command: 'opencode',
        problem: AgentRunProblem.ProviderUnavailable,
        provider: AgentProviderId.Opencode,
      })

      expect(message).toBe(
        '"opencode" needs the executable "opencode", but it is not installed or not on your PATH.'
      )
    })

    it('says what a harness offers instead of an option it does not have', () => {
      const { message } = new AgentRunError({
        configId: 'model',
        offered: ['a', 'b'],
        problem: AgentRunProblem.OptionUnavailable,
        provider: AgentProviderId.Opencode,
        value: 'z',
      })

      expect(message).toBe('"opencode" offers no model "z". It offers: a, b.')
    })

    it('says so when a harness offers nothing', () => {
      const { message } = new AgentRunError({
        configId: 'model',
        offered: [],
        problem: AgentRunProblem.OptionUnavailable,
        provider: AgentProviderId.Opencode,
        value: 'z',
      })

      expect(message).toContain('It offers: nothing.')
    })

    it('is an operational AppError named after the problem', () => {
      const error = new AgentRunError({
        command: 'x',
        problem: AgentRunProblem.ProviderUnavailable,
        provider: AgentProviderId.Opencode,
      })

      expect(error).toMatchObject({ isCatastrophic: false, name: 'agent-provider-unavailable' })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = AgentRunError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new AgentRunError({
        command: 'x',
        problem: AgentRunProblem.ProviderUnavailable,
        provider: AgentProviderId.Opencode,
      })

      expect(error).toBeInstanceOf(AppError)
    })

    it('keeps its cause', () => {
      const cause = new Error('ENOENT')

      const error = new AgentRunError(
        {
          command: 'x',
          problem: AgentRunProblem.ProviderUnavailable,
          provider: AgentProviderId.Opencode,
        },
        { cause }
      )

      expect(error.cause).toBe(cause)
    })
  })
})
