import type { Config } from '../../../definition'

export interface RenderConfigFileInput extends Pick<Config, 'board' | 'stages'> {}
