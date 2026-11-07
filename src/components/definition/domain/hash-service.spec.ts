import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import * as Canonicalize from 'canonicalize'
import { systemFileName } from '../../../shared/utils'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { hashDefinition } from './hash-service'

const agentFiles = {
  'implementer.md': 'Implement the ticket.',
  [systemFileName]: 'You are an agent.',
}
const config = configSchema.parse(createTestConfig())
const sha256HexPattern = /^[0-9a-f]{64}$/
const baselineHash = hashDefinition({ agentFiles, config })

const omittedDefault = `
version: 1
board:
  adapter: backlog-md
stages:
  - id: todo
    label: To Do
`

const explicitDefault = `
version: 1
board:
  adapter: backlog-md
policy:
  runs:
    idleTimeout: 15m
stages:
  - id: todo
    label: To Do
`

const commentedConfig = `
# the pipeline
version: 1
board:
  adapter: backlog-md # the board
stages:
  - id: todo
    label: To Do
`

describe('hash-service', () => {
  describe('hashDefinition', () => {
    it('returns a sha256 as 64 lowercase hex characters', () => {
      const hash = hashDefinition({ agentFiles, config })
      expect(hash).toMatch(sha256HexPattern)
    })

    it('returns the same hash for the same definition', () => {
      const first = hashDefinition({ agentFiles, config })
      const second = hashDefinition({ agentFiles, config })

      expect(second).toBe(first)
    })

    it('ignores the order of keys in the config and in the agent files', () => {
      const { board, policy, stages, version } = config

      const reordered = hashDefinition({
        agentFiles: {
          'implementer.md': agentFiles['implementer.md'],
          [systemFileName]: agentFiles[systemFileName],
        },
        config: { board, policy, stages, version },
      })

      expect(reordered).toBe(baselineHash)
    })

    it('keeps the order of the stages, because it is the pipeline', () => {
      const reversed = hashDefinition({
        agentFiles,
        config: { ...config, stages: config.stages.toReversed() },
      })

      expect(reversed).not.toBe(baselineHash)
    })

    it('mints a new hash for a changed config value', () => {
      const changed = hashDefinition({
        agentFiles,
        config: {
          ...config,
          stages: config.stages.map(stage => ({ ...stage, label: 'Another label' })),
        },
      })

      expect(changed).not.toBe(baselineHash)
    })

    it.each([
      ['a changed agent prompt', { ...agentFiles, [systemFileName]: 'You are another agent.' }],
      ['a renamed agent file', { 'implementer.md': agentFiles['implementer.md'], 'sys.md': 'x' }],
      ['an added agent file', { ...agentFiles, 'reviewer.md': 'Review the diff.' }],
      ['a removed agent file', { [systemFileName]: agentFiles[systemFileName] }],
    ])('mints a new hash for %s', (_, changedFiles) => {
      const changed = hashDefinition({ agentFiles: changedFiles, config })
      expect(changed).not.toBe(baselineHash)
    })

    it('does not let content move from one file into its neighbour', () => {
      const split = hashDefinition({ agentFiles: { a: 'bc', b: 'd' }, config })
      const shifted = hashDefinition({ agentFiles: { a: 'b', b: 'cd' }, config })

      expect(shifted).not.toBe(split)
    })

    it('hashes the resolved config, so an explicit default equals an omitted one', () => {
      const omitted = configSchema.parse(YAML.parse(omittedDefault))
      const explicit = configSchema.parse(YAML.parse(explicitDefault))

      const omittedHash = hashDefinition({ agentFiles, config: omitted })
      const explicitHash = hashDefinition({ agentFiles, config: explicit })

      expect(explicitHash).toBe(omittedHash)
    })

    it('mints no new hash for a comment-only edit', () => {
      const plain = configSchema.parse(YAML.parse(omittedDefault))
      const commented = configSchema.parse(YAML.parse(commentedConfig))

      const plainHash = hashDefinition({ agentFiles, config: plain })
      const commentedHash = hashDefinition({ agentFiles, config: commented })

      expect(commentedHash).toBe(plainHash)
    })

    it('refuses a config holding a number JSON cannot write', () => {
      const withNaN = { ...config, board: { ...config.board, options: { limit: Number.NaN } } }

      const hashNaN = () => hashDefinition({ agentFiles, config: withNaN })

      expect(hashNaN).toThrow()
    })

    it('throws when the definition canonicalizes to nothing', () => {
      spyOn(Canonicalize, 'default').mockReturnValueOnce(undefined)

      const hashNothing = () => hashDefinition({ agentFiles, config })

      expect(hashNothing).toThrow('A definition must canonicalize to a string.')
    })

    it('keeps the hash of a known definition the same across releases', () => {
      const knownConfig = configSchema.parse(YAML.parse(omittedDefault))

      const knownHash = hashDefinition({
        agentFiles: { [systemFileName]: 'x' },
        config: knownConfig,
      })

      // biome-ignore lint/security/noSecrets: a pinned sha256 of test data is not a secret
      expect(knownHash).toBe('80618f8ac9c468518f8ce26ea44f45756f96abd3ba4c5d34f6ffbc606bf73ee6')
    })
  })
})
