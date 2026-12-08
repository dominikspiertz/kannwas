import { describe, expect, it } from 'bun:test'
import { ExecutableState, HarnessId } from '../../harness'
import { describeHarnesses } from './describe-harnesses-service'
import { CheckState } from './doctor.types'

describe('describe-harnesses-service', () => {
  describe('describeHarnesses', () => {
    it('is ok when every harness is installed', () => {
      const result = describeHarnesses([
        { harnessId: HarnessId.Opencode, state: ExecutableState.Found },
      ])

      expect(result).toEqual({
        state: CheckState.Ok,
        summary: 'Every harness is installed (opencode).',
      })
    })

    it('fails and names each missing executable with the harness that needs it', () => {
      const result = describeHarnesses([
        { harnessId: HarnessId.Opencode, state: ExecutableState.Found },
        {
          executable: 'claude-agent-acp',
          harnessId: HarnessId.ClaudeCode,
          state: ExecutableState.CommandMissing,
        },
      ])

      expect(result).toEqual({
        fix: 'Install "claude-agent-acp" and put it on your PATH, for the agents on claude-code.',
        state: CheckState.Failed,
        summary: 'A harness executable is missing.',
      })
    })

    it('names options.binary for an executable that is not on the PATH', () => {
      const result = describeHarnesses([
        {
          executable: 'claude',
          harnessId: HarnessId.ClaudeCode,
          state: ExecutableState.DrivenExecutableMissing,
        },
      ])

      expect(result).toMatchObject({
        fix: 'Install "claude" and put it on your PATH, or point options.binary of claude-code at the "claude" executable.',
      })
    })

    it('names the binary where the executable is not', () => {
      const result = describeHarnesses([
        {
          binary: 'tools/claude',
          executable: 'claude',
          harnessId: HarnessId.ClaudeCode,
          state: ExecutableState.DrivenExecutableMissing,
        },
      ])

      expect(result).toMatchObject({
        fix: 'Point options.binary of claude-code at the "claude" executable, which is not at "tools/claude".',
      })
    })

    it('names the PATH for a binary without a slash that is not on it', () => {
      const result = describeHarnesses([
        {
          binary: 'myclaude',
          executable: 'claude',
          harnessId: HarnessId.ClaudeCode,
          state: ExecutableState.DrivenExecutableMissing,
        },
      ])

      expect(result).toMatchObject({
        fix: 'Put "myclaude" on your PATH, or point options.binary of claude-code at the "claude" executable.',
      })
    })
  })
})
