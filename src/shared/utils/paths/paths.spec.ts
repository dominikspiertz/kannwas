import { describe, expect, it } from 'bun:test'
import {
  promptFileName,
  resolveAgentsDir,
  resolveDbPath,
  resolveInstanceDir,
  resolveProjectPromptFilePath,
} from './paths'

const projectDir = '/project'

describe('paths', () => {
  describe('resolveInstanceDir', () => {
    it('puts the instance directory inside the project directory', () => {
      const instanceDir = resolveInstanceDir(projectDir)
      expect(instanceDir).toBe('/project/.kannwas')
    })
  })

  describe('resolveAgentsDir', () => {
    it('puts the agents directory inside the instance directory', () => {
      const agentsDir = resolveAgentsDir(projectDir)
      expect(agentsDir).toBe('/project/.kannwas/agents')
    })
  })

  describe('resolveDbPath', () => {
    it('puts the database file inside the instance directory', () => {
      const dbPath = resolveDbPath(projectDir)
      expect(dbPath).toBe('/project/.kannwas/project.db')
    })
  })

  describe('resolveProjectPromptFilePath', () => {
    it('puts the project prompt file inside the instance directory', () => {
      const projectPromptFilePath = resolveProjectPromptFilePath(projectDir)
      expect(projectPromptFilePath).toBe(`/project/.kannwas/${promptFileName}`)
    })
  })
})
