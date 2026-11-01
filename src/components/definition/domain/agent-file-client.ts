import { Glob } from 'bun'
import { resolveInstanceDir } from '../../../shared/utils'
import type { ReadableAgentFile } from './agent-file-client.types'

const listAgentFileNames = async (agentsDir: string) => {
  try {
    return await Array.fromAsync(new Glob('*.md').scan({ cwd: agentsDir }))
  } catch (error) {
    const isDirMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'

    if (isDirMissing) {
      return []
    }

    throw error
  }
}

/**
 * Reads every agent file of the project, in file name order. A project without an agents folder
 * has none. An unreadable file throws.
 */
export const readAgentFiles = async (projectDir: string): Promise<ReadableAgentFile[]> => {
  const agentsDir = `${resolveInstanceDir(projectDir)}/agents`
  const fileNames = await listAgentFileNames(agentsDir)

  return await Promise.all(
    fileNames.toSorted().map(async fileName => {
      const path = `${agentsDir}/${fileName}`

      return { fileName, path, text: await Bun.file(path).text() }
    })
  )
}
