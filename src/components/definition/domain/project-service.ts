import type {
  HalfInitializedProject,
  InspectProjectResult,
  UninitializedProject,
} from './inspect-project-use-case.types'
import { ProjectState } from './inspect-project-use-case.types'

/**
 * A project that has no config yet and nothing in the way of writing one.
 */
export const canInitializeProject = (
  inspectionResult: InspectProjectResult
): inspectionResult is UninitializedProject | HalfInitializedProject =>
  inspectionResult.state === ProjectState.Uninitialized ||
  inspectionResult.state === ProjectState.HalfInitialized
