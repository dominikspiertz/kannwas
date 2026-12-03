import { AppError } from '../../../shared/errors'
import { appCommandName, appName, Separator } from '../../../shared/utils'
import type { UnusableConfig } from './config.types'
import { ConfigState } from './config.types'
import { configVersion } from './config-schema'

export class InvalidConfigError extends AppError {
  readonly unusableConfig: UnusableConfig

  static describe(unusableConfig: UnusableConfig) {
    switch (unusableConfig.state) {
      case ConfigState.Missing:
        return `There is no ${appName} config in this project. Run "${appCommandName} init" to create one.`
      case ConfigState.Ambiguous:
        return `Both config.yaml and config.yml exist, so ${appName} cannot tell which one to use. Remove one of them: ${unusableConfig.paths.join(Separator.Comma)}`
      case ConfigState.Unreadable:
        return `${appName} cannot read the config file ${unusableConfig.path}: ${unusableConfig.message}`
      case ConfigState.Empty:
        return `The config file is empty. Add your board and stages, or run "${appCommandName} init" in a new project.`
      case ConfigState.Future:
        return `The config file uses format version ${unusableConfig.version}, but this ${appName} only reads up to version ${configVersion}. Upgrade ${appName} to use this config.`
      case ConfigState.Invalid: {
        const problems = unusableConfig.issues.map(({ message, path }) =>
          path ? `- ${path}: ${message}` : `- ${message}`
        )
        const configFile = unusableConfig.path
          ? `config file ${unusableConfig.path}`
          : 'config file'

        return `The ${configFile} has problems:\n${problems.join(Separator.Newline)}`
      }
      default:
        return unusableConfig satisfies never
    }
  }

  constructor(unusableConfig: UnusableConfig) {
    super('invalid-config', InvalidConfigError.describe(unusableConfig))
    this.unusableConfig = unusableConfig
  }
}
