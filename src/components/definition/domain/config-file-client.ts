import { convertToError, resolveInstanceDir } from '../../../shared/utils'
import type { ConfigFile } from './config-file-client.types'

const configFileNames = ['config.yaml', 'config.yml']

const readConfigFile = async (path: string): Promise<ConfigFile | undefined> => {
  try {
    return { path, text: await Bun.file(path).text() }
  } catch (error) {
    const readError = convertToError(error)
    const isFileMissing = 'code' in readError && readError.code === 'ENOENT'

    return isFileMissing ? undefined : { message: readError.message, path }
  }
}

/**
 * Reads the config files that exist, in the order of their names. A file that is not there is not
 * in the answer, and a file that cannot be read says why.
 */
export const readConfigFiles = async (projectDir: string) => {
  const configFiles = await Promise.all(
    configFileNames.map(name => readConfigFile(`${resolveInstanceDir(projectDir)}/${name}`))
  )

  return configFiles.filter(configFile => configFile !== undefined)
}
