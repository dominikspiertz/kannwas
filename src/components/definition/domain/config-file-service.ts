import { YAML } from 'bun'
import type { RenderConfigFileInput } from './config-file-service.types'
import { configVersion } from './config-schema'

const trailingSpaces = / +$/gm

export const renderConfigFile = ({ board, stages }: RenderConfigFileInput) =>
  [
    '# yaml-language-server: $schema=./schema/kannwas.schema.json',
    YAML.stringify({ version: configVersion }, null, 2),
    YAML.stringify({ board }, null, 2),
    YAML.stringify({ stages }, null, 2),
  ]
    .join('\n\n')
    .replace(trailingSpaces, '')
    .concat('\n')
