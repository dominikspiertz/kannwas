import { describe, expect, it } from 'bun:test'
import { locateStore } from '../../../db'
import { resolveAgentsDir } from '../../../shared/utils'
import type { InspectProjectResult } from '../../definition'
import { ConfigState, configSchema, ProjectState } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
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

    it('fails for a blocked agents folder and tells to move it aside', () => {
      const agentsDir = resolveAgentsDir('/project')

      const checkResult = describeProject({ agentsDir, state: ProjectState.AgentsBlocked })

      expect(checkResult).toEqual({
        fix: `Move ${agentsDir} aside, then run "kannwas init".`,
        state: CheckState.Failed,
        summary: 'The agents folder is a file.',
      })
    })

    it('fails for a store that holds an adopted config while config.yaml is gone', () => {
      const checkResult = describeProject({
        existingDefinition: createTestDefinition(),
        state: ProjectState.Damaged,
      })

      expect(checkResult).toEqual({
        fix: 'Restore config.yaml from version control, or move .kannwas/project.db aside to start over.',
        state: CheckState.Failed,
        summary: 'The store holds an adopted config, but config.yaml is gone.',
      })
    })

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
