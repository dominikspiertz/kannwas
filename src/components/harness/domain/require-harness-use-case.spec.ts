import { describe, expect, it, spyOn } from 'bun:test'
import { HarnessUnavailableError } from './harness.errors'
import { HarnessId, HarnessProblem } from './harness.types'
import * as Registry from './registry-service'
import { requireHarness } from './require-harness-use-case'

const projectDir = '/project'
const disableLspName = 'OPENCODE_DISABLE_LSP'
const harnesses = [{ id: HarnessId.ClaudeCode }, { id: HarnessId.Opencode }]

describe('require-harness-use-case', () => {
  describe('requireHarness', () => {
    it('hands back the harness once its executables are found', () => {
      spyOn(Bun, 'which')
        .mockReturnValueOnce('/usr/bin/claude-agent-acp')
        .mockReturnValueOnce('/usr/bin/claude')

      const { harness } = requireHarness({
        harnesses,
        harnessId: HarnessId.ClaudeCode,
        projectDir,
      })

      expect(harness).toMatchObject({ command: 'claude-agent-acp', id: HarnessId.ClaudeCode })
    })

    it('hands back the options the config sets for the harness', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/opencode')

      const options = { env: { [disableLspName]: '1' }, forwardEnv: true }

      const result = requireHarness({
        harnesses: [{ id: HarnessId.Opencode, options }],
        harnessId: HarnessId.Opencode,
        projectDir,
      })

      expect(result.options).toEqual(options)
    })

    it('hands back no options when the config sets none', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/opencode')

      const result = requireHarness({ harnesses, harnessId: HarnessId.Opencode, projectDir })
      expect(result.options).toBeUndefined()
    })

    it('looks the binary of claude-code up from the project folder', () => {
      const whichSpy = spyOn(Bun, 'which')
        .mockReturnValueOnce('/usr/bin/claude-agent-acp')
        .mockReturnValueOnce('/opt/claude')

      requireHarness({
        harnesses: [{ id: HarnessId.ClaudeCode, options: { binary: 'tools/claude' } }],
        harnessId: HarnessId.ClaudeCode,
        projectDir,
      })

      expect(whichSpy).toHaveBeenNthCalledWith(2, 'tools/claude', { cwd: projectDir })
    })

    it('names the executable the harness drives when it is not on the PATH', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/claude-agent-acp').mockReturnValueOnce(null)

      const requireWithoutClaude = () =>
        requireHarness({ harnesses, harnessId: HarnessId.ClaudeCode, projectDir })

      expect(requireWithoutClaude).toThrow(
        'needs the executable "claude", but it is not installed or not on your PATH.'
      )
    })

    it('names the option and the path of a binary where no executable file is', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/claude-agent-acp').mockReturnValueOnce(null)

      const requireWithBrokenBinary = () =>
        requireHarness({
          harnesses: [{ id: HarnessId.ClaudeCode, options: { binary: 'tools/claude' } }],
          harnessId: HarnessId.ClaudeCode,
          projectDir,
        })

      expect(requireWithBrokenBinary).toThrow(
        '"claude-code" needs the executable "claude" at "tools/claude", where its options.binary points, but no executable file is there.'
      )
    })

    it('names the command of the harness when it is not installed', () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const requireMissing = () =>
        requireHarness({ harnesses, harnessId: HarnessId.Opencode, projectDir })

      expect(requireMissing).toThrow(
        expect.objectContaining({
          unavailableHarness: {
            executable: 'opencode',
            harnessId: HarnessId.Opencode,
            problem: HarnessProblem.ExecutableMissing,
          },
        })
      )
    })

    it('refuses a harness the config does not list', () => {
      const requireUnlisted = () =>
        requireHarness({
          harnesses: [{ id: HarnessId.ClaudeCode }],
          harnessId: HarnessId.Opencode,
          projectDir,
        })

      expect(requireUnlisted).toThrow(
        expect.objectContaining({
          unavailableHarness: { harnessId: HarnessId.Opencode, problem: HarnessProblem.Unlisted },
        })
      )
    })

    it('lists the known harnesses when the registry lacks the one asked for', () => {
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValueOnce(undefined)

      const requireUnknown = () =>
        requireHarness({ harnesses, harnessId: HarnessId.Opencode, projectDir })

      expect(requireUnknown).toThrow(
        expect.objectContaining({
          unavailableHarness: expect.objectContaining({
            known: ['claude-code', 'opencode'],
            problem: HarnessProblem.Unknown,
          }),
        })
      )
    })

    it('throws the error of the harness component', () => {
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValueOnce(undefined)

      const requireUnknown = () =>
        requireHarness({ harnesses, harnessId: HarnessId.Opencode, projectDir })

      expect(requireUnknown).toThrow(HarnessUnavailableError)
    })
  })
})
