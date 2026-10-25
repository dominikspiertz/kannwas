import type { FilePath } from '../../../shared/utils'

export interface RunDaemonInput {
  /**
   * Called once the project, the board and the store are checked and the first tick is next.
   */
  onReady: () => void
  projectDir: FilePath
  signal: AbortSignal
}
