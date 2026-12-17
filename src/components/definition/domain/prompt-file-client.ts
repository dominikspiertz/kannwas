import type { Definition } from '../../../db'
import { assetsDir, promptFileName, resolveProjectPromptFilePath } from '../../../shared/utils'

/**
 * Reads the shipped system prompt and the project's own prompt file, empty when it has none.
 */
export const readPromptFiles = async (
  projectDir: string
): Promise<Pick<Definition, 'projectPrompt' | 'systemPrompt'>> => {
  const projectFile = Bun.file(resolveProjectPromptFilePath(projectDir))
  const systemPrompt = (await Bun.file(`${assetsDir}/${promptFileName}`).text()).trim()

  if (!(await projectFile.exists())) {
    return { projectPrompt: '', systemPrompt }
  }

  return { projectPrompt: (await projectFile.text()).trim(), systemPrompt }
}
