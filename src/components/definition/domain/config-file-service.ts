import { YAML } from 'bun'
import { appCommandName, Separator, trailingSpacesPattern } from '../../../shared/utils'
import { ConfigState } from './config.types'
import type { ConfigFile } from './config-file-client.types'
import type { RenderConfigFileInput } from './config-file-service.types'
import { configVersion } from './config-schema'

/**
 * The one config file of a project, or why there is none to read.
 */
export const chooseConfigFile = (configFiles: ConfigFile[]) => {
  const [configFile, ...otherConfigFiles] = configFiles

  if (!configFile) {
    return { state: ConfigState.Missing }
  }

  if (otherConfigFiles.length > 0) {
    return { paths: configFiles.map(({ path }) => path), state: ConfigState.Ambiguous }
  }

  if ('message' in configFile) {
    const { message, path } = configFile

    return { message, path, state: ConfigState.Unreadable }
  }

  return configFile
}

export const renderConfigFile = ({ board, harnesses, stages }: RenderConfigFileInput) =>
  [
    `# yaml-language-server: $schema=./schema/${appCommandName}.schema.json`,
    YAML.stringify({ version: configVersion }, null, 2),
    YAML.stringify({ board }, null, 2),
    YAML.stringify({ harnesses }, null, 2),
    YAML.stringify({ stages }, null, 2),
  ]
    .join(Separator.BlankLine)
    .replace(trailingSpacesPattern, '')
    .concat(Separator.Newline)
