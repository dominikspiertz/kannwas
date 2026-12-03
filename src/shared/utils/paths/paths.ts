import { isStandaloneExecutable } from 'bun'
import { appCommandName, appName } from '../app'

export const assetsDir = isStandaloneExecutable
  ? `${import.meta.dir}/assets`
  : `${import.meta.dir}/../../../assets`

export const resolveInstanceDir = (projectDir: string) => `${projectDir}/.${appCommandName}`

export const resolveAgentsDir = (projectDir: string) => `${resolveInstanceDir(projectDir)}/agents`

export const systemPromptFileName = `${appName.toUpperCase()}.md`

export const resolveSystemPromptFilePath = (projectDir: string) =>
  `${resolveInstanceDir(projectDir)}/${systemPromptFileName}`

export const resolveDbPath = (projectDir: string) => `${resolveInstanceDir(projectDir)}/project.db`
