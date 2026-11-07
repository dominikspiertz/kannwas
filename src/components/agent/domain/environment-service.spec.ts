import { describe, expect, it } from 'bun:test'
import { createHarnessEnv } from './environment-service'

describe('environment-service', () => {
  describe('createHarnessEnv', () => {
    it('passes on the home and the PATH of the person', () => {
      const env = createHarnessEnv({ HOME: '/home/a', PATH: '/usr/bin' })

      expect(env).toEqual({ HOME: '/home/a', PATH: '/usr/bin' })
    })

    it('leaves out a key or token the person has in the environment', () => {
      const env = createHarnessEnv({ ANTHROPIC_API_KEY: 'secret', HOME: '/home/a' })

      expect(env).toEqual({ HOME: '/home/a' })
    })

    it('leaves out a name that is not set', () => {
      const env = createHarnessEnv({ HOME: undefined })

      expect(env).toEqual({})
    })

    it('adds what the provider asks for, and lets it win', () => {
      const env = createHarnessEnv({ HOME: '/home/a' }, { EXTRA: 'x', HOME: '/elsewhere' })

      expect(env).toEqual({ EXTRA: 'x', HOME: '/elsewhere' })
    })
  })
})
