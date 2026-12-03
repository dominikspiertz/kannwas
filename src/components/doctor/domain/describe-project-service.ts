import { appCommandName, appName, Separator } from '../../../shared/utils'
import type { InspectProjectResult } from '../../definition'
import { ConfigState, InvalidConfigError, ProjectState } from '../../definition'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

const initHint = `Run "${appCommandName} init".`

const describeConfigProblems = (
  inspectionResult: Extract<InspectProjectResult, { issues: unknown }>
) => inspectionResult.issues.map(({ message, path }) => (path ? `${path}: ${message}` : message))

/**
 * The check result a state of the project stands for.
 */
export const describeProject = (inspectionResult: InspectProjectResult): CheckResult => {
  switch (inspectionResult.state) {
    case ConfigState.Loaded:
      return { state: CheckState.Ok, summary: 'The config loads and the store holds it.' }
    case ProjectState.Unadopted:
      return {
        fix: `Run "${appCommandName} up": the daemon adopts the config.`,
        state: CheckState.Warning,
        summary: 'The config loads, but the store holds no adopted config yet.',
      }
    case ProjectState.Uninitialized:
      return {
        fix: initHint,
        state: CheckState.Failed,
        summary: `This is not a ${appName} project.`,
      }
    case ProjectState.HalfInitialized:
      return {
        fix: initHint,
        state: CheckState.Failed,
        summary: `${appName} files exist, but there is no config.`,
      }
    case ProjectState.AgentsBlocked:
      return {
        fix: `Move ${inspectionResult.agentsDir} aside, then run "${appCommandName} init".`,
        state: CheckState.Failed,
        summary: 'The agents folder is a file.',
      }
    case ProjectState.Damaged:
      return {
        fix: `Restore config.yaml from version control, or move .${appCommandName}/project.db aside to start over.`,
        state: CheckState.Failed,
        summary: 'The store holds an adopted config, but config.yaml is gone.',
      }
    case ProjectState.StoreUnreadable:
      return {
        state: CheckState.Skipped,
        summary: 'The store cannot be opened, so the store check reports on it.',
      }
    case ConfigState.Invalid:
      return {
        fix: describeConfigProblems(inspectionResult).join(Separator.Newline),
        state: CheckState.Failed,
        summary: 'The config file has problems.',
      }
    default:
      return {
        state: CheckState.Failed,
        summary: InvalidConfigError.describe(inspectionResult),
      }
  }
}
