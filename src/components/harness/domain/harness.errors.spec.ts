import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { HarnessUnavailableError } from './harness.errors'
import { HarnessId, HarnessProblem } from './harness.types'

describe('harness.errors', () => {
  describe('HarnessUnavailableError', () => {
    it('lists the known harnesses for one nobody knows', () => {
      const { message } = new HarnessUnavailableError({
        harnessId: 'nope',
        known: ['claude-code', 'opencode'],
        problem: HarnessProblem.Unknown,
      })

      expect(message).toBe('No harness is called "nope". Known harnesses: claude-code, opencode.')
    })

    it('names the executable that is missing', () => {
      const { message } = new HarnessUnavailableError({
        executable: 'opencode',
        harnessId: HarnessId.Opencode,
        problem: HarnessProblem.ExecutableMissing,
      })

      expect(message).toBe(
        '"opencode" needs the executable "opencode", but it is not installed or not on your PATH.'
      )
    })

    it('names the executable and the binary of the configured harness that points at no executable file', () => {
      const { message } = new HarnessUnavailableError({
        binary: 'tools/claude',
        executable: 'claude',
        harnessId: HarnessId.ClaudeCode,
        problem: HarnessProblem.ExecutableMissing,
      })

      expect(message).toBe(
        '"claude-code" needs the executable "claude" at "tools/claude", where its options.binary points, but no executable file is there.'
      )
    })

    it('names the PATH for a binary without a slash that is not on it', () => {
      const { message } = new HarnessUnavailableError({
        binary: 'myclaude',
        executable: 'claude',
        harnessId: HarnessId.ClaudeCode,
        problem: HarnessProblem.ExecutableMissing,
      })

      expect(message).toBe(
        '"claude-code" needs the executable "claude", which its options.binary names "myclaude", but "myclaude" is not on your PATH.'
      )
    })

    it('names a harness the config does not list', () => {
      const { message } = new HarnessUnavailableError({
        harnessId: HarnessId.Opencode,
        problem: HarnessProblem.Unlisted,
      })

      expect(message).toBe('"opencode" is not listed under harnesses in the config.')
    })

    it('says what a harness offers instead of an option it does not have', () => {
      const { message } = new HarnessUnavailableError({
        configId: 'model',
        harnessId: HarnessId.Opencode,
        offered: ['a', 'b'],
        problem: HarnessProblem.OptionUnavailable,
        value: 'z',
      })

      expect(message).toBe('"opencode" offers no model "z". It offers: a, b.')
    })

    it('says so when a harness offers nothing', () => {
      const { message } = new HarnessUnavailableError({
        configId: 'model',
        harnessId: HarnessId.Opencode,
        offered: [],
        problem: HarnessProblem.OptionUnavailable,
        value: 'z',
      })

      expect(message).toContain('It offers: nothing.')
    })

    it('is an operational AppError named for an unavailable harness', () => {
      const error = new HarnessUnavailableError({
        executable: 'x',
        harnessId: HarnessId.Opencode,
        problem: HarnessProblem.ExecutableMissing,
      })

      expect(error).toMatchObject({ isCatastrophic: false, name: 'harness-unavailable' })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: 'foreign' } as never

      const foreignResult = HarnessUnavailableError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new HarnessUnavailableError({
        executable: 'x',
        harnessId: HarnessId.Opencode,
        problem: HarnessProblem.ExecutableMissing,
      })

      expect(error).toBeInstanceOf(AppError)
    })

    it('keeps its cause', () => {
      const cause = new Error('ENOENT')

      const error = new HarnessUnavailableError(
        {
          executable: 'x',
          harnessId: HarnessId.Opencode,
          problem: HarnessProblem.ExecutableMissing,
        },
        { cause }
      )

      expect(error.cause).toBe(cause)
    })
  })
})
