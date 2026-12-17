import { isStandaloneExecutable } from 'bun'
import { appCommandName, appName } from '../app'

export const assetsDir = isStandaloneExecutable
  ? `${import.meta.dir}/assets`
  : `${import.meta.dir}/../../../assets`

export const resolveInstanceDir = (projectDir: string) => `${projectDir}/.${appCommandName}`

export const resolveAgentsDir = (projectDir: string) => `${resolveInstanceDir(projectDir)}/agents`

export const promptFileName = `${appName.toUpperCase()}.md`

export const resolveProjectPromptFilePath = (projectDir: string) =>
  `${resolveInstanceDir(projectDir)}/${promptFileName}`

export const resolveDbPath = (projectDir: string) => `${resolveInstanceDir(projectDir)}/project.db`
