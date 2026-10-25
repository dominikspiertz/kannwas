import type { FilePath } from '../../../shared/utils'
import type { Board } from './board.types'

export interface RequireBoardByNameInput {
  name: Board['name']
  projectDir: FilePath
}
