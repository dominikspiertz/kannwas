import { Glob } from 'bun'
import { resolveAgentsDir } from '../../../shared/utils'
import type { ReadableAgentFile } from './agent-file-client.types'

const isMissingError = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT'

const listAgentFileNames = async (agentsDir: string) => {
  try {
    return await Array.fromAsync(new Glob('*.md').scan({ cwd: agentsDir }))
  } catch (error) {
    if (isMissingError(error)) {
      return []
    }

    throw error
  }
}

/**
 * Whether something that is not a folder sits where the agents folder belongs.
 */
export const isAgentsDirBlocked = async (projectDir: string) => {
  try {
    const agentsStats = await Bun.file(resolveAgentsDir(projectDir)).stat()

    return !agentsStats.isDirectory()
  } catch (error) {
    if (isMissingError(error)) {
      return false
    }

    throw error
  }
}

/**
 * Reads every agent file of the project, in file name order. A project without an agents folder
 * has none. An unreadable file throws.
 */
export const readAgentFiles = async (projectDir: string): Promise<ReadableAgentFile[]> => {
  const agentsDir = resolveAgentsDir(projectDir)
  const fileNames = await listAgentFileNames(agentsDir)

  return await Promise.all(
    fileNames.toSorted().map(async fileName => {
      const path = `${agentsDir}/${fileName}`

      return { fileName, path, text: await Bun.file(path).text() }
    })
  )
}
