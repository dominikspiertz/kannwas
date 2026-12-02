import { describe, expect, it } from 'bun:test'
import { AgentProviderId } from '../../agent'
import { describeHarnesses } from './describe-harnesses-service'
import { CheckState } from './doctor.types'

describe('describe-harnesses-service', () => {
  describe('describeHarnesses', () => {
    it('skips when no stage runs an agent', () => {
      const checkResult = describeHarnesses([])
      expect(checkResult).toMatchObject({ state: CheckState.Skipped })
    })

    it('is ok when every harness is installed', () => {
      const checkResult = describeHarnesses([{ providerId: AgentProviderId.Opencode }])
      expect(checkResult).toMatchObject({ state: CheckState.Ok })
    })

    it('fails and names each missing executable with the harness that needs it', () => {
      const checkResult = describeHarnesses([
        { providerId: AgentProviderId.Opencode },
        { missingExecutable: 'claude', providerId: AgentProviderId.ClaudeCode },
      ])

      expect(checkResult).toEqual({
        fix: 'Install "claude" and put it on your PATH, for the agents on claude-code.',
        state: CheckState.Failed,
        summary: 'A harness executable is not installed.',
      })
    })
  })
})
