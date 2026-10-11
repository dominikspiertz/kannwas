import { describe, expect, it } from 'bun:test'
import { resolveDbPath, resolveInstanceDir } from './paths'

const projectDir = '/project'

describe('paths', () => {
  describe('resolveInstanceDir', () => {
    it('puts the instance directory inside the project directory', () => {
      const instanceDir = resolveInstanceDir(projectDir)

      expect(instanceDir).toBe('/project/.kannwas')
    })
  })

  describe('resolveDbPath', () => {
    it('puts the database file inside the instance directory', () => {
      const dbPath = resolveDbPath(projectDir)

      expect(dbPath).toBe('/project/.kannwas/project.db')
    })
  })
})
