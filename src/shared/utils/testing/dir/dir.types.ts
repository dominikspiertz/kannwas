import type { FilePath } from '../../file'

export type CreateTempDir = () => FilePath
export type DestroyTempDir = (dir: FilePath) => Promise<void>
