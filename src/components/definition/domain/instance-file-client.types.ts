import type { FilePath } from '../../../shared/utils'
import type { renderConfigFile } from './config-file-service'
export interface WriteInstanceFilesInput {
  configText: ReturnType<typeof renderConfigFile>
  projectDir: FilePath
}

export interface WriteInstanceFilesResult {
  written: FilePath[]
  skipped: FilePath[]
}
