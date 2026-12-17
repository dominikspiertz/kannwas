import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import * as Canonicalize from 'canonicalize'
import { sha256HexPattern } from '../../../shared/utils'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { hashDefinition } from './hash-service'

const agentFiles = { 'implementer.md': 'Implement the ticket.' }
const systemPrompt = 'Report, do not write to the board.'
const config = configSchema.parse(createTestConfig())
const baselineHash = hashDefinition({ agentFiles, config, systemPrompt })

const omittedDefault = `
version: 1
board:
  adapter: backlog-md
harnesses:
  - id: claude-code
stages:
  - id: todo
    label: To Do
`

const explicitDefault = `
version: 1
board:
  adapter: backlog-md
harnesses:
  - id: claude-code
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
harnesses:
  - id: claude-code
stages:
  - id: todo
    label: To Do
`

describe('hash-service', () => {
  describe('hashDefinition', () => {
    it('returns a sha256 as 64 lowercase hex characters', () => {
      const hash = hashDefinition({ agentFiles, config, systemPrompt })
      expect(hash).toMatch(sha256HexPattern)
    })

    it('returns the same hash for the same definition', () => {
      const firstHash = hashDefinition({ agentFiles, config, systemPrompt })
      const secondHash = hashDefinition({ agentFiles, config, systemPrompt })

      expect(secondHash).toBe(firstHash)
    })

    it('ignores the order of keys in the config and in the agent files', () => {
      const { board, policy, harnesses, stages, version } = config

      const reordered = hashDefinition({
        agentFiles: { 'implementer.md': agentFiles['implementer.md'] },
        config: { board, harnesses, policy, stages, version },
        systemPrompt,
      })

      expect(reordered).toBe(baselineHash)
    })

    it('keeps the order of the stages, because it is the pipeline', () => {
      const reversed = hashDefinition({
        agentFiles,
        config: { ...config, stages: config.stages.toReversed() },
        systemPrompt,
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
        systemPrompt,
      })

      expect(changed).not.toBe(baselineHash)
    })

    it.each([
      ['a changed agent prompt', { 'implementer.md': 'Implement it differently.' }],
      ['a renamed agent file', { 'builder.md': agentFiles['implementer.md'] }],
      ['an added agent file', { ...agentFiles, 'reviewer.md': 'Review the diff.' }],
      ['a removed agent file', {}],
    ])('mints a new hash for %s', (_, changedFiles) => {
      const changed = hashDefinition({ agentFiles: changedFiles, config, systemPrompt })
      expect(changed).not.toBe(baselineHash)
    })

    it('mints a new hash for a changed system prompt', () => {
      const changed = hashDefinition({ agentFiles, config, systemPrompt: 'Another rule.' })
      expect(changed).not.toBe(baselineHash)
    })

    it('does not let content move from one file into its neighbour', () => {
      const split = hashDefinition({ agentFiles: { a: 'bc', b: 'd' }, config, systemPrompt })
      const shifted = hashDefinition({ agentFiles: { a: 'b', b: 'cd' }, config, systemPrompt })

      expect(shifted).not.toBe(split)
    })

    it('hashes the resolved config, so an explicit default equals an omitted one', () => {
      const omitted = configSchema.parse(YAML.parse(omittedDefault))
      const explicit = configSchema.parse(YAML.parse(explicitDefault))

      const omittedHash = hashDefinition({ agentFiles, config: omitted, systemPrompt })
      const explicitHash = hashDefinition({ agentFiles, config: explicit, systemPrompt })

      expect(explicitHash).toBe(omittedHash)
    })

    it('mints no new hash for a comment-only edit', () => {
      const plain = configSchema.parse(YAML.parse(omittedDefault))
      const commented = configSchema.parse(YAML.parse(commentedConfig))

      const plainHash = hashDefinition({ agentFiles, config: plain, systemPrompt })
      const commentedHash = hashDefinition({ agentFiles, config: commented, systemPrompt })

      expect(commentedHash).toBe(plainHash)
    })

    it('refuses a config holding a number JSON cannot write', () => {
      const { policy } = config
      const runs = { ...policy.runs, maxConcurrent: Number.NaN }
      const withNaN = { ...config, policy: { ...policy, runs } }

      const hashNaN = () => hashDefinition({ agentFiles, config: withNaN, systemPrompt })

      expect(hashNaN).toThrow('NaN is not allowed')
    })

    it('throws when the definition canonicalizes to nothing', () => {
      spyOn(Canonicalize, 'default').mockReturnValueOnce(undefined)

      const hashNothing = () => hashDefinition({ agentFiles, config, systemPrompt })

      expect(hashNothing).toThrow('A definition must canonicalize to a string.')
    })

    it('keeps the hash of a known definition the same across releases', () => {
      const knownConfig = configSchema.parse(YAML.parse(omittedDefault))

      const knownHash = hashDefinition({
        agentFiles: { 'implementer.md': 'x' },
        config: knownConfig,
        systemPrompt: 'y',
      })

      // biome-ignore lint/security/noSecrets: a pinned sha256 of test data is not a secret
      expect(knownHash).toBe('231094ca43959c95eeac50e6d6364e19a2f107431c97bd5de64c68d5afa33241')
    })
  })
})
