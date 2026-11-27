import type { GlobScanOptions } from 'bun'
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

export interface FindCreatedInstanceEntriesInput
  extends Pick<WriteInstanceFilesInput, 'projectDir'>,
    Pick<WriteInstanceFilesResult, 'written'> {
  /**
   * The entries the instance directory held before. Absent: the directory did not exist.
   */
  instanceEntries?: string[]
}

export interface ScanInstanceDirInput
  extends Pick<WriteInstanceFilesInput, 'projectDir'>,
    Required<Pick<GlobScanOptions, 'onlyFiles'>> {
  pattern: string
}
