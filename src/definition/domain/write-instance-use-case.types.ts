import type { FilePath } from '../../shared/utils'
import type { RenderConfigFileInput } from './config-file-service.types'

export interface WriteInstanceInput extends RenderConfigFileInput {
  projectDir: FilePath
}

export interface WriteInstanceResult {
  written: FilePath[]
  skipped: FilePath[]
}
