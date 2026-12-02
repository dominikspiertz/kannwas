import type { FilePath } from '../../../shared/utils'

export const CheckState = {
  Failed: 'failed',
  Ok: 'ok',
  Skipped: 'skipped',
  Warning: 'warning',
} as const

export type CheckState = (typeof CheckState)[keyof typeof CheckState]

export const DoctorArea = {
  Agents: 'agents',
  Board: 'board',
  Project: 'project',
} as const

export type DoctorArea = (typeof DoctorArea)[keyof typeof DoctorArea]

export interface CheckInput {
  projectDir: FilePath
}

export interface CheckResult {
  /**
   * What a person does about a warning or a failure.
   */
  fix?: string
  state: CheckState
  summary: string
}

export interface Check {
  area: DoctorArea
  id: string
  run: (input: CheckInput) => Promise<CheckResult>
}

export interface CheckedResult extends CheckResult, Pick<Check, 'area' | 'id'> {}
