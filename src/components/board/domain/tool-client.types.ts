export interface RanTool {
  exitCode: number
  hasRun: true
  stderr: string
  stdout: string
}

export interface FailedTool {
  hasRun: false
  message: string
}

export type RunToolResult = RanTool | FailedTool

export interface RunToolInput {
  args: string[]
  executable: string
  /**
   * Where the executable runs. Defaults to the current directory.
   */
  projectDir?: string
  /**
   * How long the executable may run before it is stopped. Defaults to 30 seconds.
   */
  timeoutMs?: number
}
