export interface RanToolVersion {
  exitCode: number
  hasRun: true
  stderr: string
  stdout: string
}

export interface FailedToolVersion {
  hasRun: false
  message: string
}

export type ToolVersionRun = RanToolVersion | FailedToolVersion
