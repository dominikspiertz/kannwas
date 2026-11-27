import type { ReadableConfigFile } from './config-file-client.types'

export interface ParseConfigFileInput
  extends Pick<ReadableConfigFile, 'text'>,
    Partial<Pick<ReadableConfigFile, 'path'>> {}
