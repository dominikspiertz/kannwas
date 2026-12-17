import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { ConfigState } from './config.types'
import { configVersion } from './config-schema'
import { parseConfig, parseConfigFile } from './parse-config-service'

const minimal = `
version: ${configVersion}
board:
  adapter: backlog-md
harnesses:
  - id: claude-code
stages:
  - id: doing
    label: Doing
`

describe('parse-config-service', () => {
  describe('parseConfig', () => {
    it('loads a minimal file and fills the policy defaults', () => {
      const result = parseConfig(minimal)

      expect(result).toMatchObject({
        config: { policy: { runs: { idleTimeout: '15m' } } },
        state: ConfigState.Loaded,
      })
    })

    it.each([
      ['nothing', ''],
      ['whitespace', '  \n\n'],
      ['only comments', '# nothing here\n'],
    ])('reports a file with %s as empty', (_, text) => {
      const result = parseConfig(text)
      expect(result).toEqual({ state: ConfigState.Empty })
    })

    it('reports a newer version as future, before looking at the rest', () => {
      const result = parseConfig(`version: ${configVersion + 1}\nsomething: new\n`)
      expect(result).toEqual({ state: ConfigState.Future, version: configVersion + 1 })
    })

    it.each([
      ['a syntax error', 'stages: [\n'],
      ['no version', 'board:\n  adapter: backlog-md\n'],
      ['a version that is not an integer', 'version: one\n'],
    ])('reports %s as invalid', (_, text) => {
      const result = parseConfig(text)
      expect(result.state).toBe(ConfigState.Invalid)
    })

    it.each([
      ['a bare value', 'hello\n'],
      ['a list', '- a\n- b\n'],
      ['two documents', 'version: 1\n---\nversion: 1\n'],
    ])('explains that %s is not a mapping', (_, text) => {
      const result = parseConfig(text)

      expect(result).toEqual({
        issues: [
          {
            message: 'The file must be one mapping, not a list, a value or several documents.',
            path: '',
          },
        ],
        state: ConfigState.Invalid,
      })
    })

    it('names the path of a schema problem', () => {
      const result = parseConfig(`${minimal}  - id: Review\n    label: Review\n`)

      expect(result).toMatchObject({
        issues: [{ path: 'stages[1].id' }],
        state: ConfigState.Invalid,
      })
    })

    it('reports every problem at once', () => {
      const result = parseConfig(`${minimal}extra: true\npolicy:\n  runs:\n    maxConcurrent: 0\n`)

      expect(result).toMatchObject({
        issues: [{ path: 'policy.runs.maxConcurrent' }, { path: '' }],
      })
    })

    it('rethrows an error that is not a syntax error', () => {
      spyOn(YAML, 'parse').mockImplementationOnce(() => {
        throw new TypeError('not yaml')
      })

      const parse = () => parseConfig(minimal)

      expect(parse).toThrow(TypeError)
    })
  })

  describe('parseConfigFile', () => {
    it('names the file of a config that does not parse', () => {
      const result = parseConfigFile({ path: '/project/.kannwas/config.yaml', text: 'stages: [\n' })

      expect(result).toMatchObject({
        path: '/project/.kannwas/config.yaml',
        state: ConfigState.Invalid,
      })
    })

    it('names no file for a config text that was not read from one', () => {
      const result = parseConfigFile({ text: 'stages: [\n' })
      expect(result).not.toHaveProperty('path')
    })

    it('loads a valid file like a config text', () => {
      const result = parseConfigFile({ path: '/project/.kannwas/config.yaml', text: minimal })
      expect(result).toEqual(parseConfig(minimal))
    })
  })
})
