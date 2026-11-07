import { isStandaloneExecutable } from 'bun'

export const assetsDir = isStandaloneExecutable
  ? `${import.meta.dir}/assets`
  : `${import.meta.dir}/../../../assets`

export const resolveInstanceDir = (projectDir: string) => `${projectDir}/.kannwas`

export const resolveAgentsDir = (projectDir: string) => `${resolveInstanceDir(projectDir)}/agents`

export const systemFileName = 'system.md'

export const resolveSystemFilePath = (projectDir: string) =>
  `${resolveInstanceDir(projectDir)}/${systemFileName}`

export const resolveDbPath = (projectDir: string) => `${resolveInstanceDir(projectDir)}/project.db`
