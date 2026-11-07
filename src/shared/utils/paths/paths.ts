import { isStandaloneExecutable } from 'bun'

export const assetsDir = isStandaloneExecutable
  ? `${import.meta.dir}/assets`
  : `${import.meta.dir}/../../../assets`

export const resolveInstanceDir = (projectDir: string) => `${projectDir}/.kannwas`

export const resolveAgentsDir = (projectDir: string) => `${resolveInstanceDir(projectDir)}/agents`

export const systemPromptFileName = 'KANNWAS.md'

export const resolveSystemPromptFilePath = (projectDir: string) =>
  `${resolveInstanceDir(projectDir)}/${systemPromptFileName}`

export const resolveDbPath = (projectDir: string) => `${resolveInstanceDir(projectDir)}/project.db`
