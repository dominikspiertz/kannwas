import type { FilePath } from '../../file'

export type CreateTempDir = () => FilePath
export type DestroyTempDir = (tempDir: FilePath) => Promise<void>
