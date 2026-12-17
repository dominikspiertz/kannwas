import { assetsDir, resolveSystemPromptFilePath, systemPromptFileName } from '../../../shared/utils'
import type { SystemPromptFiles } from './system-prompt.types'

export const readSystemPromptFiles = async (projectDir: string): Promise<SystemPromptFiles> => {
  const projectFile = Bun.file(resolveSystemPromptFilePath(projectDir))
  const shippedRules = await Bun.file(`${assetsDir}/${systemPromptFileName}`).text()

  if (!(await projectFile.exists())) {
    return { projectRules: '', shippedRules }
  }

  return { projectRules: await projectFile.text(), shippedRules }
}
