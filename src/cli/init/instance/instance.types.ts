import type { FilePath } from '../../../shared/utils'
import type { RenderConfigFileInput } from '../config-file'

export interface WriteInstanceInput extends RenderConfigFileInput {
  root: FilePath
}

export interface WriteInstanceResult {
  written: FilePath[]
  skipped: FilePath[]
}
