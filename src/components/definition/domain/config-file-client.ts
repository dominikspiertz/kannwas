import { resolveInstanceDir } from '../../../shared/utils'
import type { ConfigFileRead } from './config-file-client.types'

const configFileNames = ['config.yaml', 'config.yml']

const readConfigFile = async (path: string): Promise<ConfigFileRead> => {
  try {
    return { exists: true, path, text: await Bun.file(path).text() }
  } catch (error) {
    const isFileMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'

    if (isFileMissing) {
      return { exists: false, path }
    }

    return { error, exists: true, path }
  }
}

export const readConfigFiles = async (projectDir: string) =>
  await Promise.all(
    configFileNames.map(name => readConfigFile(`${resolveInstanceDir(projectDir)}/${name}`))
  )
