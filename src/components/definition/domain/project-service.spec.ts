import { describe, expect, it } from 'bun:test'
import { ConfigState } from './config.types'
import { ProjectState } from './inspect-project-use-case.types'
import { canInitializeProject } from './project-service'

describe('project-service', () => {
  describe('canInitializeProject', () => {
    it.each([
      ['an uninitialized project', ProjectState.Uninitialized],
      ['a half initialized project', ProjectState.HalfInitialized],
    ])('accepts %s', (_, state) => {
      const canInitialize = canInitializeProject({ state })

      expect(canInitialize).toBe(true)
    })

    it.each([
      ['a project with a blocked agents folder', ProjectState.AgentsBlocked],
      ['a project that was never adopted', ProjectState.Unadopted],
      ['a project with a damaged store', ProjectState.Damaged],
      ['a project with an unreadable store', ProjectState.StoreUnreadable],
      ['a project with an empty config', ConfigState.Empty],
    ])('refuses %s', (_, state) => {
      const canInitialize = canInitializeProject({ state } as Parameters<
        typeof canInitializeProject
      >[0])

      expect(canInitialize).toBe(false)
    })
  })
})
