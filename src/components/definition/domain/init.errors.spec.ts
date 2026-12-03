import { describe, expect, it } from 'bun:test'
import { locateStore } from '../../../db'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { createTestDefinition } from '../data-access/definition.fixtures'
import { ConfigState } from './config.types'
import { InitError } from './init.errors'
import { InitProblem } from './init.types'
import { ProjectState } from './inspect-project-use-case.types'

const storeLocation = locateStore('/project')

describe('init.errors', () => {
  describe('InitError', () => {
    it('says what failed, that nothing was changed and what to do', () => {
      const { message } = new InitError({
        cause: new Error('disk full'),
        createdEntries: [],
        problem: InitProblem.StoreFailed,
        storeLocation,
      })

      expect(message).toBe(
        'Kannwas could not set up its store (/project/.kannwas/project.db): disk full. Nothing was changed. Fix the problem and run "kannwas init" again.'
      )
    })

    it('says what could not be undone and names the entries to remove by hand', () => {
      const { message } = new InitError({
        cause: new Error('disk full'),
        createdEntries: ['/project/.kannwas/config.yaml', '/project/.kannwas/schema'],
        problem: InitProblem.StoreFailed,
        rollbackCause: new Error('permission denied'),
        storeLocation,
      })

      expect(message).toBe(
        'Kannwas could not set up its store (/project/.kannwas/project.db): disk full. It could not undo its changes either: permission denied. Remove these entries Kannwas created and run "kannwas init" again: /project/.kannwas/config.yaml, /project/.kannwas/schema.'
      )
    })

    it('keeps the cause of a failed undo', () => {
      const rollbackCause = new Error('permission denied')

      const error = new InitError({
        cause: new Error('x'),
        createdEntries: [],
        problem: InitProblem.StoreFailed,
        rollbackCause,
        storeLocation,
      })

      expect(error.rollbackCause).toBe(rollbackCause)
    })

    it('names a reason that is not an Error too', () => {
      const { message } = new InitError({
        cause: 'locked',
        createdEntries: [],
        problem: InitProblem.StoreFailed,
        storeLocation,
      })

      expect(message).toContain('): locked.')
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = InitError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new InitError({
        cause: new Error('x'),
        createdEntries: [],
        problem: InitProblem.StoreFailed,
        storeLocation,
      })

      expect(error).toBeInstanceOf(AppError)
    })

    it('is operational and named init-store-failed', () => {
      const error = new InitError({
        cause: new Error('x'),
        createdEntries: [],
        problem: InitProblem.StoreFailed,
        storeLocation,
      })

      expect(error).toMatchObject({ isCatastrophic: false, name: 'init-store-failed' })
    })

    it('keeps its cause', () => {
      const cause = new Error('x')

      const error = new InitError({
        cause,
        createdEntries: [],
        problem: InitProblem.StoreFailed,
        storeLocation,
      })

      expect(error.cause).toBe(cause)
    })

    it.each([
      [
        'a file in place of the agents folder',
        { agentsDir: '/project/.kannwas/agents', state: ProjectState.AgentsBlocked },
        '/project/.kannwas/agents is a file',
      ],
      [
        'a config no store adopted',
        { state: ProjectState.Unadopted },
        'This project is not initialized',
      ],
      [
        'a damaged project',
        { existingDefinition: createTestDefinition(), state: ProjectState.Damaged },
        'Restore config.yaml from version control',
      ],
      [
        'an unreadable store',
        { cause: new Error('x'), state: ProjectState.StoreUnreadable, storeLocation },
        `cannot read its existing store (${storeLocation})`,
      ],
      ['an empty config', { state: ConfigState.Empty }, 'The config file is empty.'],
      ['a newer config version', { state: ConfigState.Future, version: 99 }, 'format version 99'],
    ] as const)('names %s in a refusal', (_, inspectionResult, expectedText) => {
      const { message } = new InitError({ inspectionResult, problem: InitProblem.Refused })
      expect(message).toContain(expectedText)
    })

    it('keeps the inspection that was refused', () => {
      const inspectionResult = { state: ConfigState.Empty } as const

      const error = new InitError({ inspectionResult, problem: InitProblem.Refused })

      expect(error.inspectionResult).toBe(inspectionResult)
    })

    it('has no cause and is named init-refused', () => {
      const error = new InitError({
        inspectionResult: { state: ConfigState.Empty },
        problem: InitProblem.Refused,
      })

      expect(error).toMatchObject({ cause: undefined, name: 'init-refused' })
    })
  })
})
