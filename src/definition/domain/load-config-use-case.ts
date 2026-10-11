import { InvalidConfigError } from './config.errors'
import type { InspectConfigResult, ValidConfig } from './config.types'
import { ConfigState } from './config.types'
import { readConfigFiles } from './config-file-client'
import type { ConfigFileRead } from './config-file-client.types'
import { parseConfig } from './parse-config-service'

const chooseConfigFile = (configFileReads: ConfigFileRead[]) => {
  const configFiles = configFileReads.filter(configFileRead => configFileRead.exists)
  const [configFile] = configFiles

  if (!configFile) {
    return { state: ConfigState.Uninitialized }
  }

  if (configFiles.length > 1) {
    return { paths: configFiles.map(({ path }) => path), state: ConfigState.Ambiguous }
  }

  if ('error' in configFile) {
    const { error, path } = configFile
    const message = error instanceof Error ? error.message : String(error)

    return { message, path, state: ConfigState.Unreadable }
  }

  return configFile
}

function assertConfigLoaded(
  inspectionResult: InspectConfigResult
): asserts inspectionResult is ValidConfig {
  if (inspectionResult.state !== ConfigState.Loaded) {
    throw new InvalidConfigError(inspectionResult)
  }
}

export const inspectConfig = async (projectDir: string): Promise<InspectConfigResult> => {
  const configFileReads = await readConfigFiles(projectDir)
  const chosenConfigFile = chooseConfigFile(configFileReads)

  if ('text' in chosenConfigFile) {
    return parseConfig(chosenConfigFile.text)
  }

  return chosenConfigFile
}

export const loadConfig = async (projectDir: string) => {
  const inspectionResult = await inspectConfig(projectDir)
  assertConfigLoaded(inspectionResult)

  return inspectionResult.config
}
