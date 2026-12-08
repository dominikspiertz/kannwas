import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { HarnessId } from './harness.types'
import { harnessSchema } from './harness-schema'

const settingName = 'CLAUDE_CODE_USE_BEDROCK'
const envOptions = { env: { [settingName]: '1' }, forwardEnv: true }

describe('harness-schema', () => {
  describe('harnessSchema', () => {
    it.each([
      ['claude-code', HarnessId.ClaudeCode],
      ['opencode', HarnessId.Opencode],
    ])('accepts forwardEnv and env on %s', (_, id) => {
      const harness = { id, options: envOptions }

      const parsedHarness = harnessSchema.parse(harness)

      expect(parsedHarness).toEqual(harness)
    })

    it.each([
      ['claude-code', HarnessId.ClaudeCode],
      ['opencode', HarnessId.Opencode],
    ])('accepts empty options on %s', (_, id) => {
      const { success } = harnessSchema.safeParse({ id, options: {} })
      expect(success).toBe(true)
    })

    it('keeps the binary of claude-code beside forwardEnv and env', () => {
      const harness = {
        id: HarnessId.ClaudeCode,
        options: { ...envOptions, binary: 'tools/claude' },
      }

      const parsedHarness = harnessSchema.parse(harness)

      expect(parsedHarness).toEqual(harness)
    })

    it('adds no forwardEnv where the config sets none', () => {
      const parsedHarness = harnessSchema.parse({ id: HarnessId.Opencode, options: {} })
      expect(parsedHarness).toEqual({ id: HarnessId.Opencode, options: {} })
    })

    it.each([
      ['a forwardEnv that is text', { forwardEnv: 'true' }],
      ['a forwardEnv that is a number', { forwardEnv: 1 }],
      ['an env value that is a number', { env: { [settingName]: 1 } }],
      ['an env value that is a switch', { env: { [settingName]: true } }],
      ['an env that is a list', { env: [settingName] }],
      ['an option opencode does not take', { model: 'sonnet' }],
    ])('refuses %s', (_, options) => {
      const { success } = harnessSchema.safeParse({ id: HarnessId.Opencode, options })
      expect(success).toBe(false)
    })

    it.each([
      ['an unknown id', { id: 'codex' }],
      ['a missing id', {}],
    ])('names the harnesses for %s', (_, harness) => {
      const { error } = harnessSchema.safeParse(harness)

      expect(error?.issues).toMatchObject([
        { message: 'Expected one of the harnesses: claude-code, opencode', path: ['id'] },
      ])
    })

    it('keeps the text of zod for a harness that is not a mapping', () => {
      const { error } = harnessSchema.safeParse('claude-code')
      expect(error?.issues).toMatchObject([{ code: 'invalid_type', expected: 'object' }])
    })

    it('publishes forwardEnv as a switch on both harnesses', () => {
      const published = z.toJSONSchema(harnessSchema, { io: 'input' })

      const forwardEnvPublished = {
        description: expect.stringContaining('including any key or token in it'),
        type: 'boolean',
      }

      expect(published).toMatchObject({
        oneOf: [
          { properties: { options: { properties: { forwardEnv: forwardEnvPublished } } } },
          { properties: { options: { properties: { forwardEnv: forwardEnvPublished } } } },
        ],
      })
    })

    it('publishes env as names with text values on both harnesses', () => {
      const published = z.toJSONSchema(harnessSchema, { io: 'input' })

      const envPublished = {
        additionalProperties: { type: 'string' },
        description: expect.stringContaining('never put a secret here'),
        type: 'object',
      }

      expect(published).toMatchObject({
        oneOf: [
          { properties: { options: { properties: { env: envPublished } } } },
          { properties: { options: { properties: { env: envPublished } } } },
        ],
      })
    })

    it('publishes neither option as required', () => {
      const published = z.toJSONSchema(harnessSchema, { io: 'input' })

      expect(published).not.toMatchObject({
        oneOf: [
          { properties: { options: { required: expect.anything() } } },
          { properties: { options: { required: expect.anything() } } },
        ],
      })
    })
  })
})
