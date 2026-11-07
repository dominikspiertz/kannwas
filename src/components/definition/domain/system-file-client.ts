import { assetsDir, resolveSystemFilePath, systemFileName } from '../../../shared/utils'

/**
 * Reads the framework rules every agent runs under: the system file of the project when it has
 * one, else the one the binary ships.
 */
export const readSystemFile = async (projectDir: string) => {
  const projectFile = Bun.file(resolveSystemFilePath(projectDir))
  const systemFile = (await projectFile.exists())
    ? projectFile
    : Bun.file(`${assetsDir}/${systemFileName}`)

  return await systemFile.text()
}
