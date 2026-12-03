import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { InvalidConfigError } from './config.errors'
import { ConfigState } from './config.types'

describe('config.errors', () => {
  describe('InvalidConfigError', () => {
    it.each([
      [
        'a missing config',
        { state: ConfigState.Missing },
        'There is no Kannwas config in this project. Run "kannwas init" to create one.',
      ],
      [
        'two config files',
        { paths: ['/p/config.yaml', '/p/config.yml'], state: ConfigState.Ambiguous },
        'Both config.yaml and config.yml exist, so Kannwas cannot tell which one to use. Remove one of them: /p/config.yaml, /p/config.yml',
      ],
      [
        'an unreadable file',
        { message: 'permission denied', path: '/p/config.yaml', state: ConfigState.Unreadable },
        'Kannwas cannot read the config file /p/config.yaml: permission denied',
      ],
      [
        'an empty file',
        { state: ConfigState.Empty },
        'The config file is empty. Add your board and stages, or run "kannwas init" in a new project.',
      ],
      [
        'a newer version',
        { state: ConfigState.Future, version: 99 },
        'The config file uses format version 99, but this Kannwas only reads up to version 1. Upgrade Kannwas to use this config.',
      ],
    ])('explains %s', (_, unusableConfig, message) => {
      const error = new InvalidConfigError(unusableConfig)
      expect(error.message).toBe(message)
    })

    it('lists every issue with its path', () => {
      const issues = [
        { message: 'Invalid input', path: 'board' },
        { message: 'Stage ids must be unique.', path: 'stages' },
      ]

      const { message } = new InvalidConfigError({ issues, state: ConfigState.Invalid })

      expect(message).toMatchInlineSnapshot(`
        "The config file has problems:
        - board: Invalid input
        - stages: Stage ids must be unique."
      `)
    })

    it('names the file and leaves out an empty path', () => {
      const issues = [
        { message: 'YAML Parse error: Unexpected token', path: '' },
        { message: 'Invalid input', path: 'board' },
      ]

      const { message } = new InvalidConfigError({
        issues,
        path: '/p/.kannwas/config.yaml',
        state: ConfigState.Invalid,
      })

      expect(message).toMatchInlineSnapshot(`
        "The config file /p/.kannwas/config.yaml has problems:
        - YAML Parse error: Unexpected token
        - board: Invalid input"
      `)
    })

    it('is an operational error named invalid-config', () => {
      const error = new InvalidConfigError({ state: ConfigState.Empty })
      expect(error).toMatchObject({ isCatastrophic: false, name: 'invalid-config' })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = InvalidConfigError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new InvalidConfigError({ state: ConfigState.Empty })
      expect(error).toBeInstanceOf(AppError)
    })

    it('keeps the config state it was built from', () => {
      const unusableConfig: ConstructorParameters<typeof InvalidConfigError>[0] = {
        state: ConfigState.Future,
        version: 99,
      }

      const error = new InvalidConfigError(unusableConfig)

      expect(error.unusableConfig).toBe(unusableConfig)
    })
  })
})
