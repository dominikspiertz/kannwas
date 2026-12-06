import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { HarnessId } from '../../harness'
import { AdoptionRefusedError } from './adopt.errors'
import type { RefusedAdoption } from './adopt-definition-use-case.types'
import { AdoptionState } from './adopt-definition-use-case.types'
import { ConfigState } from './config.types'
import type { AgentFileProblem } from './resolve-agent-service.types'
import { AgentProblem } from './resolve-agent-service.types'

describe('adopt.errors', () => {
  describe('AdoptionRefusedError', () => {
    it.each<[string, AgentFileProblem[], string]>([
      [
        'an agent without a file',
        [{ agent: 'implementer', problem: AgentProblem.Missing }],
        'The agent files cannot be used: agent implementer has no file with that id.',
      ],
      [
        'an agent in several files',
        [{ agent: 'reviewer', fileNames: ['a.md', 'b.md'], problem: AgentProblem.Duplicate }],
        'The agent files cannot be used: agent reviewer is in several files (a.md, b.md).',
      ],
      [
        'an agent file that is not valid',
        [
          {
            fileName: 'broken.md',
            issues: [
              { message: 'Invalid input: expected string, received undefined', path: 'model' },
              { message: 'Unrecognized key: "stage"', path: '' },
            ],
            problem: AgentProblem.Invalid,
          },
        ],
        'The agent files cannot be used: broken.md is not a valid agent file (model: Invalid input: expected string, received undefined; Unrecognized key: "stage").',
      ],
      [
        'an agent on a harness the config does not list',
        [{ agent: 'dev', harness: HarnessId.Opencode, problem: AgentProblem.UnlistedHarness }],
        'The agent files cannot be used: agent dev runs on opencode, which config.yaml does not list under harnesses.',
      ],
      [
        'several problems',
        [
          { agent: 'implementer', problem: AgentProblem.Missing },
          {
            fileName: 'broken.md',
            issues: [{ message: 'YAML Parse error: Unexpected token', path: '' }],
            problem: AgentProblem.Invalid,
          },
        ],
        'The agent files cannot be used: agent implementer has no file with that id, broken.md is not a valid agent file (YAML Parse error: Unexpected token).',
      ],
    ])('says what is wrong with %s', (_, problems, message) => {
      const error = new AdoptionRefusedError({ problems, state: AdoptionState.AgentsRefused })
      expect(error.message).toBe(message)
    })

    it('words a refused config the way the config does', () => {
      const error = new AdoptionRefusedError({
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Empty },
      })

      expect(error.message).toBe(
        'The config file is empty. Add your board and stages, or run "kannwas init" in a new project.'
      )
    })

    it('points a config that is gone back to version control, since init refuses a project with a store', () => {
      const error = new AdoptionRefusedError({
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Missing },
      })

      expect(error.message).toBe(
        'The config file is gone. Restore config.yaml from version control, or move .kannwas/project.db aside and run "kannwas init" to start over.'
      )
    })

    it('keeps the refusal for the caller', () => {
      const refusedAdoption: RefusedAdoption = {
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Missing },
      }

      const error = new AdoptionRefusedError(refusedAdoption)

      expect(error.refusedAdoption).toBe(refusedAdoption)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = AdoptionRefusedError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('hands back an agent problem outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = AdoptionRefusedError.describeAgentProblem(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new AdoptionRefusedError({
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Missing },
      })

      expect(error).toBeInstanceOf(AppError)
    })
  })
})
