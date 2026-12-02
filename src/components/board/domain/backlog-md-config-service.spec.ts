import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { parseBacklogMdConfig } from './backlog-md-config-service'
import { BacklogMdConfigState } from './backlog-md-config-service.types'

describe('backlog-md-config-service', () => {
  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('parseBacklogMdConfig', () => {
    it('reads the statuses and ignores the other keys', () => {
      const result = parseBacklogMdConfig('project_name: "demo"\nstatuses: ["To Do", "Done"]\n')
      expect(result).toEqual({ state: BacklogMdConfigState.Loaded, statuses: ['To Do', 'Done'] })
    })

    it.each([
      ['no statuses', 'project_name: demo\n', 'statuses: Invalid input'],
      ['an empty status list', 'statuses: []\n', 'statuses: Too small'],
      ['a status that is not text', 'statuses: [1]\n', 'statuses[0]: Invalid input'],
      ['a file that is not a mapping', '- a\n- b\n', 'config: Invalid input'],
    ])('refuses %s', (_, configText, expectedMessage) => {
      const result = parseBacklogMdConfig(configText)

      expect(result).toEqual({
        message: expect.stringContaining(expectedMessage),
        state: BacklogMdConfigState.Invalid,
      })
    })

    it('refuses text that is not YAML', () => {
      const result = parseBacklogMdConfig('statuses: [\n')
      expect(result.state).toBe(BacklogMdConfigState.Invalid)
    })

    it('rethrows an error that is not a syntax error', () => {
      spyOn(YAML, 'parse').mockImplementationOnce(() => {
        throw new TypeError('not yaml')
      })

      const parse = () => parseBacklogMdConfig('statuses: [a]')

      expect(parse).toThrow(TypeError)
    })
  })
})
