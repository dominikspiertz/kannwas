import type { FilePath } from '../../../shared/utils'
import type { BacklogMdConfigFile } from './backlog-md-config-client.types'

/**
 * The three places `backlog init` puts its config: the root file, or beside the tasks.
 */
const configFileNames = ['backlog.config.yml', 'backlog/config.yml', '.backlog/config.yml']

export const readBacklogMdConfigFile = async (
  projectDir: FilePath
): Promise<BacklogMdConfigFile | undefined> => {
  for (const name of configFileNames) {
    const file = Bun.file(`${projectDir}/${name}`)

    if (await file.exists()) {
      return { path: file.name ?? name, text: await file.text() }
    }
  }

  return undefined
}
