import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import * as Canonicalize from 'canonicalize'
import { sha256HexPattern } from '../../../shared/utils'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { hashDefinition } from './hash-service'

const agentFiles = { 'implementer.md': 'Implement the ticket.' }
const systemPrompt = 'Report, do not write to the board.'
const projectPrompt = 'Run the tests before you report.'
const promptFiles = { projectPrompt, systemPrompt }
const config = configSchema.parse(createTestConfig())
const baselineHash = hashDefinition({ ...promptFiles, agentFiles, config })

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
      const hash = hashDefinition({ ...promptFiles, agentFiles, config })
      expect(hash).toMatch(sha256HexPattern)
    })

    it('returns the same hash for the same definition', () => {
      const firstHash = hashDefinition({ ...promptFiles, agentFiles, config })
      const secondHash = hashDefinition({ ...promptFiles, agentFiles, config })

      expect(secondHash).toBe(firstHash)
    })

    it('ignores the order of keys in the config and in the agent files', () => {
      const { board, policy, harnesses, stages, version } = config

      const reordered = hashDefinition({
        ...promptFiles,
        agentFiles: { 'implementer.md': agentFiles['implementer.md'] },
        config: { board, harnesses, policy, stages, version },
      })

      expect(reordered).toBe(baselineHash)
    })

    it('keeps the order of the stages, because it is the pipeline', () => {
      const reversed = hashDefinition({
        ...promptFiles,
        agentFiles,
        config: { ...config, stages: config.stages.toReversed() },
      })

      expect(reversed).not.toBe(baselineHash)
    })

    it('mints a new hash for a changed config value', () => {
      const changed = hashDefinition({
        ...promptFiles,
        agentFiles,
        config: {
          ...config,
          stages: config.stages.map(stage => ({ ...stage, label: 'Another label' })),
        },
      })

      expect(changed).not.toBe(baselineHash)
    })

    it.each([
      ['a changed agent prompt', { 'implementer.md': 'Implement it differently.' }],
      ['a renamed agent file', { 'builder.md': agentFiles['implementer.md'] }],
      ['an added agent file', { ...agentFiles, 'reviewer.md': 'Review the diff.' }],
      ['a removed agent file', {}],
    ])('mints a new hash for %s', (_, changedFiles) => {
      const changed = hashDefinition({ ...promptFiles, agentFiles: changedFiles, config })
      expect(changed).not.toBe(baselineHash)
    })

    it('mints a new hash for a changed system prompt', () => {
      const changed = hashDefinition({
        ...promptFiles,
        agentFiles,
        config,
        systemPrompt: 'Another rule.',
      })

      expect(changed).not.toBe(baselineHash)
    })

    it('mints a new hash for a changed project prompt', () => {
      const changed = hashDefinition({
        ...promptFiles,
        agentFiles,
        config,
        projectPrompt: 'Another rule.',
      })

      expect(changed).not.toBe(baselineHash)
    })

    it('does not let content move from one file into its neighbour', () => {
      const split = hashDefinition({ ...promptFiles, agentFiles: { a: 'bc', b: 'd' }, config })
      const shifted = hashDefinition({ ...promptFiles, agentFiles: { a: 'b', b: 'cd' }, config })

      expect(shifted).not.toBe(split)
    })

    it('hashes the resolved config, so an explicit default equals an omitted one', () => {
      const omitted = configSchema.parse(YAML.parse(omittedDefault))
      const explicit = configSchema.parse(YAML.parse(explicitDefault))

      const omittedHash = hashDefinition({ ...promptFiles, agentFiles, config: omitted })
      const explicitHash = hashDefinition({ ...promptFiles, agentFiles, config: explicit })

      expect(explicitHash).toBe(omittedHash)
    })

    it('mints no new hash for a comment-only edit', () => {
      const plain = configSchema.parse(YAML.parse(omittedDefault))
      const commented = configSchema.parse(YAML.parse(commentedConfig))

      const plainHash = hashDefinition({ ...promptFiles, agentFiles, config: plain })
      const commentedHash = hashDefinition({ ...promptFiles, agentFiles, config: commented })

      expect(commentedHash).toBe(plainHash)
    })

    it('refuses a config holding a number JSON cannot write', () => {
      const { policy } = config
      const runs = { ...policy.runs, maxConcurrent: Number.NaN }
      const withNaN = { ...config, policy: { ...policy, runs } }

      const hashNaN = () => hashDefinition({ ...promptFiles, agentFiles, config: withNaN })

      expect(hashNaN).toThrow('NaN is not allowed')
    })

    it('throws when the definition canonicalizes to nothing', () => {
      spyOn(Canonicalize, 'default').mockReturnValueOnce(undefined)

      const hashNothing = () => hashDefinition({ ...promptFiles, agentFiles, config })

      expect(hashNothing).toThrow('A definition must canonicalize to a string.')
    })

    it('keeps the hash of a known definition the same across releases', () => {
      const knownConfig = configSchema.parse(YAML.parse(omittedDefault))

      const knownHash = hashDefinition({
        agentFiles: { 'implementer.md': 'x' },
        config: knownConfig,
        projectPrompt: 'z',
        systemPrompt: 'y',
      })

      // biome-ignore lint/security/noSecrets: a pinned sha256 of test data is not a secret
      expect(knownHash).toBe('a5c8b9a82ad93d74936855bdfb19ed16ff1d4dd427ddd14c1a1c9424233bcb53')
    })
  })
})
