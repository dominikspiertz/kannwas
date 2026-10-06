// biome-ignore lint/correctness/noNodejsModules: Bun has no rename API
import { rename } from 'node:fs/promises'
import { createId } from '../ids'
import type { FileContent, FilePath } from './file.types'

export const writeFileAtomic = async (path: FilePath, content: FileContent) => {
  const temporaryPath = `${path}.${createId()}.tmp`

  await Bun.write(temporaryPath, content)
  await rename(temporaryPath, path)
}
