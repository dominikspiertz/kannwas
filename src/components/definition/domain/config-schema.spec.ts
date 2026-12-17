import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'

describe('config-schema', () => {
  describe('configSchema', () => {
    it('accepts a minimal config', () => {
      const config = createTestConfig()

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it('accepts every optional section', () => {
      const config = createTestConfig({
        policy: { runs: { idleTimeout: '10m', maxConcurrent: 1 } },
        repo: { baseBranch: 'main' },
      })

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it('accepts every harness Kannwas knows', () => {
      const config = createTestConfig({ harnesses: [{ id: 'claude-code' }, { id: 'opencode' }] })

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it('accepts a binary for claude-code', () => {
      const config = createTestConfig({
        harnesses: [{ id: 'claude-code', options: { binary: 'tools/claude' } }],
      })

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it('trims the binary of claude-code', () => {
      const config = createTestConfig({
        harnesses: [{ id: 'claude-code', options: { binary: ' tools/claude ' } }],
      })

      const { harnesses } = configSchema.parse(config)

      expect(harnesses).toEqual([{ id: 'claude-code', options: { binary: 'tools/claude' } }])
    })

    it('accepts a stage id that starts with a digit', () => {
      const config = createTestConfig({ stages: [{ id: '1st-review', label: '1st Review' }] })

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it('accepts a stage with no agent as a human stage', () => {
      const config = createTestConfig({ stages: [{ id: 'review', label: 'Review' }] })

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it.each([
      ['an unknown top-level key', { extra: true }],
      ['a version this schema does not describe', { version: 2 }],
      ['no board', { board: undefined }],
      ['an empty adapter name', { board: { adapter: '' } }],
      ['no stages', { stages: [] }],
      ['a stage with no label', { stages: [{ id: 'doing' }] }],
      ['a stage id with uppercase letters', { stages: [{ id: 'Doing', label: 'Doing' }] }],
      ['a stage id that starts with a hyphen', { stages: [{ id: '-first', label: 'First' }] }],
      ['an unknown stage key', { stages: [{ handle: '@a', id: 'doing', label: 'Doing' }] }],
      ['an unknown policy section', { policy: { run: {} } }],
      ['an unknown policy key', { policy: { runs: { leaseTtl: '10m' } } }],
      ['a policy duration that is not a string', { policy: { runs: { idleTimeout: 900_000 } } }],
      ['a concurrency below one', { policy: { runs: { maxConcurrent: 0 } } }],
      ['no failure allowed before a stall', { policy: { runs: { maxFailures: 0 } } }],
      ['a negative rework limit', { policy: { runs: { maxReworks: -1 } } }],
      ['no harnesses', { harnesses: undefined }],
      ['a harness with no id', { harnesses: [{}] }],
      [
        'a harness with a key it does not take',
        { harnesses: [{ binary: 'opencode', id: 'opencode' }] },
      ],
      ['a harness Kannwas does not know', { harnesses: [{ id: 'claude-cli' }] }],
      [
        'a binary on opencode, which drives no executable',
        { harnesses: [{ id: 'opencode', options: { binary: 'opencode' } }] },
      ],
      ['an empty binary', { harnesses: [{ id: 'claude-code', options: { binary: '' } }] }],
      ['a binary of whitespace', { harnesses: [{ id: 'claude-code', options: { binary: '  ' } }] }],
      [
        'an option claude-code does not take',
        { harnesses: [{ id: 'claude-code', options: { model: 'sonnet' } }] },
      ],
      ['an unknown repo key', { repo: { branch: 'main' } }],
    ])('refuses %s', (_, change) => {
      const config = { ...createTestConfig(), ...change }

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(false)
    })

    it('refuses two stages with one id', () => {
      const config = createTestConfig({
        stages: [
          { id: 'doing', label: 'Doing' },
          { id: 'doing', label: 'Again' },
        ],
      })

      const result = configSchema.safeParse(config)

      expect(result.error?.issues).toMatchObject([
        { message: 'Stage ids must be unique.', path: ['stages'] },
      ])
    })

    it('refuses an empty list of harnesses, saying why one is needed', () => {
      const config = createTestConfig({ harnesses: [] })

      const result = configSchema.safeParse(config)

      expect(result.error?.issues).toMatchObject([
        {
          message: 'The config lists no harness: Kannwas has no harness to run without one.',
          path: ['harnesses'],
        },
      ])
    })

    it('refuses a harness listed twice, naming it', () => {
      const config = createTestConfig({ harnesses: [{ id: 'opencode' }, { id: 'opencode' }] })

      const result = configSchema.safeParse(config)

      expect(result.error?.issues).toMatchObject([
        {
          message: 'The harness "opencode" is listed more than once.',
          path: ['harnesses'],
        },
      ])
    })

    it('publishes each harness as its own schema, keyed by a fixed id', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })

      expect(published).toMatchObject({
        properties: {
          harnesses: {
            items: {
              oneOf: [
                { properties: { id: { enum: ['claude-code'] } } },
                { properties: { id: { enum: ['opencode'] } } },
              ],
            },
          },
        },
      })
    })

    it('publishes the binary as an option of claude-code', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })

      expect(published).toMatchObject({
        properties: {
          harnesses: {
            items: {
              oneOf: [
                {
                  properties: {
                    options: { properties: { binary: { minLength: 1, type: 'string' } } },
                  },
                },
                {},
              ],
            },
          },
        },
      })
    })

    it('publishes forwardEnv and env as the options of opencode, and nothing else', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })

      expect(published).toMatchObject({
        properties: {
          harnesses: {
            items: {
              oneOf: [
                {},
                {
                  properties: {
                    options: {
                      additionalProperties: false,
                      properties: {
                        env: { type: 'object' },
                        forwardEnv: { type: 'boolean' },
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      })
    })

    it('publishes the harnesses as required', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })

      expect(published).toMatchObject({ required: expect.arrayContaining(['harnesses']) })
    })

    it.each([
      ['a bare number', '15', 'has no unit'],
      ['a negative duration', '-5m', 'not a positive duration'],
      ['a zero duration', '0s', 'not a positive duration'],
      ['words', 'soon', 'not a positive duration'],
    ])('refuses %s as a duration', (_, value, message) => {
      const config = createTestConfig({ policy: { runs: { idleTimeout: value } } })

      const result = configSchema.safeParse(config)

      expect(result.error?.issues).toMatchObject([
        { message: expect.stringContaining(message), path: ['policy', 'runs', 'idleTimeout'] },
      ])
    })

    it('accepts a compound duration', () => {
      const config = createTestConfig({ policy: { runs: { timeout: '1h 30m' } } })

      const { success } = configSchema.safeParse(config)

      expect(success).toBe(true)
    })

    it('publishes a duration as a plain string', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })

      expect(published).toMatchObject({
        properties: {
          policy: { properties: { runs: { properties: { timeout: { type: 'string' } } } } },
        },
      })
    })

    it('fills every policy default when the section is absent', () => {
      const config = createTestConfig()

      const resolved = configSchema.parse(config)

      expect(resolved).toMatchObject({
        policy: {
          daemon: { tickInterval: '1s' },
          retention: { events: '90d' },
          runs: { idleTimeout: '15m', maxConcurrent: 2, maxFailures: 3, timeout: '2h' },
        },
      })
    })

    it('keeps a value the file sets over its default', () => {
      const config = createTestConfig({ policy: { runs: { idleTimeout: '10m' } } })

      const resolved = configSchema.parse(config)

      expect(resolved).toMatchObject({
        policy: { daemon: { tickInterval: '1s' }, runs: { idleTimeout: '10m', maxConcurrent: 2 } },
      })
    })

    it('publishes a schema that does not require the policy section', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })
      expect(published.required).not.toContain('policy')
    })

    it('publishes a schema that refuses unknown keys', () => {
      const published = z.toJSONSchema(configSchema, { io: 'input' })
      expect(published.additionalProperties).toBe(false)
    })
  })
})
