import { isStandaloneExecutable } from 'bun'
import { appCommandName, appName } from '../app'
import { lastPathSegmentWithSlashPattern } from '../regex'

const isDir = async (path: string) => {
  try {
    const pathStats = await Bun.file(path).stat()

    return pathStats.isDirectory()
  } catch (error) {
    const isPathMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'

    if (isPathMissing) {
      return false
    }

    throw error
  }
}

export const assetsDir = isStandaloneExecutable
  ? `${import.meta.dir}/assets`
  : `${import.meta.dir}/../../../assets`

export const resolveInstanceDir = (projectDir: string) => `${projectDir}/.${appCommandName}`

/**
 * The nearest folder, from `dir` up to the root, that holds an instance directory.
 */
export const findProjectDir = async (dir: string): Promise<string | undefined> => {
  if (await isDir(resolveInstanceDir(dir))) {
    return dir
  }

  const parentDir = dir.replace(lastPathSegmentWithSlashPattern, '') || '/'

  if (parentDir === dir) {
    return
  }

  return await findProjectDir(parentDir)
}

export const resolveAgentsDir = (projectDir: string) => `${resolveInstanceDir(projectDir)}/agents`

export const promptFileName = `${appName.toUpperCase()}.md`

export const resolveProjectPromptFilePath = (projectDir: string) =>
  `${resolveInstanceDir(projectDir)}/${promptFileName}`

export const resolveDbPath = (projectDir: string) => `${resolveInstanceDir(projectDir)}/project.db`
