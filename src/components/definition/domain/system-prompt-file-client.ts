import { assetsDir, resolveSystemPromptFilePath, systemPromptFileName } from '../../../shared/utils'

/**
 * Reads the system prompt every agent runs under: the system prompt file of the project when it
 * has one, else the one the binary ships.
 */
export const readSystemPromptFile = async (projectDir: string) => {
  const projectFile = Bun.file(resolveSystemPromptFilePath(projectDir))
  const systemPromptFile = (await projectFile.exists())
    ? projectFile
    : Bun.file(`${assetsDir}/${systemPromptFileName}`)

  return await systemPromptFile.text()
}
