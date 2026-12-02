import { describe, expect, it } from 'bun:test'
import { locateStore } from '../../../db'
import type { InspectProjectResult } from '../../definition'
import { ConfigState, configSchema, ProjectState } from '../../definition'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { describeProject } from './describe-project-service'
import { CheckState } from './doctor.types'

const [badPath, badMessage] = ['stages', 'needs at least one stage']

describe('describe-project-service', () => {
  describe('describeProject', () => {
    it('is ok for a config that loads', () => {
      const checkResult = describeProject({
        config: configSchema.parse(createTestConfig()),
        state: ConfigState.Loaded,
      })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('warns about a config the store does not hold yet, and says the daemon adopts it', () => {
      const checkResult = describeProject({ state: ProjectState.Unadopted })

      expect(checkResult).toMatchObject({
        fix: 'Run "kannwas up": the daemon adopts the config.',
        state: CheckState.Warning,
      })
    })

    it.each([
      ['an uninitialized project', { state: ProjectState.Uninitialized }],
      ['a half initialized project', { state: ProjectState.HalfInitialized }],
    ] satisfies [string, InspectProjectResult][])(
      'tells to run init for %s',
      (_, inspectionResult) => {
        const checkResult = describeProject(inspectionResult)

        expect(checkResult).toMatchObject({ fix: 'Run "kannwas init".', state: CheckState.Failed })
      }
    )

    it('leaves a store that cannot be opened to the store check', () => {
      const checkResult = describeProject({
        cause: new Error('file is not a database'),
        state: ProjectState.StoreUnreadable,
        storeLocation: locateStore('/project'),
      })

      expect(checkResult).toEqual({
        state: CheckState.Skipped,
        summary: 'The store cannot be opened, so the store check reports on it.',
      })
    })

    it('lists the problems of an invalid config as the fix', () => {
      const checkResult = describeProject({
        issues: [{ message: badMessage, path: badPath }],
        state: ConfigState.Invalid,
      })

      expect(checkResult).toMatchObject({
        fix: `${badPath}: ${badMessage}`,
        state: CheckState.Failed,
      })
    })

    it('fails with the sentence of the config error for a config that cannot be used', () => {
      const checkResult = describeProject({ state: ConfigState.Empty })

      expect(checkResult).toMatchObject({
        state: CheckState.Failed,
        summary:
          'The config file is empty. Add your board and stages, or run "kannwas init" in a new project.',
      })
    })
  })
})
