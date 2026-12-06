import { describe, expect, it } from 'bun:test'
import { HarnessId } from '../../harness'
import { describeHarnesses } from './describe-harnesses-service'
import { CheckState } from './doctor.types'

describe('describe-harnesses-service', () => {
  describe('describeHarnesses', () => {
    it('is ok when every harness is installed', () => {
      const checkResult = describeHarnesses([{ harnessId: HarnessId.Opencode }])

      expect(checkResult).toEqual({
        state: CheckState.Ok,
        summary: 'Every harness is installed (opencode).',
      })
    })

    it('fails and names each missing executable with the harness that needs it', () => {
      const checkResult = describeHarnesses([
        { harnessId: HarnessId.Opencode },
        { harnessId: HarnessId.ClaudeCode, missingExecutable: 'claude' },
      ])

      expect(checkResult).toEqual({
        fix: 'Install "claude" and put it on your PATH, for the agents on claude-code.',
        state: CheckState.Failed,
        summary: 'A harness executable is not installed.',
      })
    })
  })
})
