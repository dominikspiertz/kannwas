import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createHarnessEnv } from './environment-service'

const secretName = 'KANNWAS_SPEC_SECRET'
const grantsName = 'KANNWAS_SPEC_GRANTS'

describe('environment-service', () => {
  beforeEach(() => {
    Bun.env[secretName] = 'daemon-secret'
    Bun.env[grantsName] = 'daemon-value'
  })

  afterEach(() => {
    Reflect.deleteProperty(Bun.env, secretName)
    Reflect.deleteProperty(Bun.env, grantsName)
  })

  describe('createHarnessEnv', () => {
    it('passes on the home and the PATH of the person', () => {
      const env = createHarnessEnv({})
      expect(env).toMatchObject({ HOME: Bun.env.HOME, PATH: Bun.env.PATH })
    })

    it('leaves out a key or token the person has in the environment', () => {
      const env = createHarnessEnv({})
      expect(env).not.toHaveProperty(secretName)
    })

    it('leaves out the rest of the environment when forwardEnv is false', () => {
      const env = createHarnessEnv({ options: { forwardEnv: false } })
      expect(env).not.toHaveProperty(secretName)
    })

    it('passes on the whole environment of the daemon when forwardEnv is true', () => {
      const env = createHarnessEnv({ options: { forwardEnv: true } })
      expect(env).toMatchObject({ [secretName]: 'daemon-secret' })
    })

    it('adds the env of the harness options', () => {
      const env = createHarnessEnv({ options: { env: { CLAUDE_CODE_USE_BEDROCK: '1' } } })
      expect(env).toMatchObject({ CLAUDE_CODE_USE_BEDROCK: '1' })
    })

    it('lets the env of the harness options win over a forwarded variable', () => {
      const env = createHarnessEnv({
        options: { env: { [secretName]: 'config-value' }, forwardEnv: true },
      })

      expect(env).toMatchObject({ [secretName]: 'config-value' })
    })

    it('adds what the harness sets, and lets it win over the baseline', () => {
      const env = createHarnessEnv({ harnessEnv: { EXTRA: 'x', HOME: '/elsewhere' } })
      expect(env).toMatchObject({ EXTRA: 'x', HOME: '/elsewhere' })
    })

    it('lets what the harness sets win over the env of the harness options and a forwarded variable', () => {
      const env = createHarnessEnv({
        harnessEnv: { [grantsName]: 'grants' },
        options: { env: { [grantsName]: 'config-value' }, forwardEnv: true },
      })

      expect(env).toMatchObject({ [grantsName]: 'grants' })
    })
  })
})
