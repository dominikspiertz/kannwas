import { InvalidConfigError } from './config.errors'
import type { InspectConfigResult, ValidConfig } from './config.types'
import { ConfigState } from './config.types'
import { readConfigFiles } from './config-file-client'
import { chooseConfigFile } from './config-file-service'
import { parseConfigFile } from './parse-config-service'

function assertConfigLoaded(
  inspectionResult: InspectConfigResult
): asserts inspectionResult is ValidConfig {
  if (inspectionResult.state !== ConfigState.Loaded) {
    throw new InvalidConfigError(inspectionResult)
  }
}

export const inspectConfig = async (projectDir: string): Promise<InspectConfigResult> => {
  const chosenConfigFile = chooseConfigFile(await readConfigFiles(projectDir))

  if ('text' in chosenConfigFile) {
    return parseConfigFile(chosenConfigFile)
  }

  return chosenConfigFile
}

export const loadConfig = async (projectDir: string) => {
  const inspectionResult = await inspectConfig(projectDir)
  assertConfigLoaded(inspectionResult)

  return inspectionResult.config
}
