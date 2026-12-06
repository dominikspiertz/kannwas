import type { Config } from './config-schema.types'

export interface RenderConfigFileInput extends Pick<Config, 'board' | 'harnesses' | 'stages'> {}
