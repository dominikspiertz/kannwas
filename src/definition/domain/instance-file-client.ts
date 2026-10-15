import { assetsDir, resolveInstanceDir, writeFileAtomic } from '../../shared/utils'
import type {
  WriteInstanceFilesInput,
  WriteInstanceFilesResult,
} from './instance-file-client.types'
import { renderSchemaFile } from './schema-file-service'

export const writeInstanceFiles = async ({ configText, projectDir }: WriteInstanceFilesInput) => {
  const instanceDir = resolveInstanceDir(projectDir)
  const writeInstanceFilesResult: WriteInstanceFilesResult = { skipped: [], written: [] }

  // config.yaml goes last: its presence is the marker that init finished
  const instanceFiles: Parameters<typeof writeFileAtomic>[] = [
    [`${instanceDir}/schema/kannwas.schema.json`, renderSchemaFile()],
    [`${instanceDir}/.gitignore`, await Bun.file(`${assetsDir}/.gitignore`).text()],
    [`${instanceDir}/config.yaml`, configText],
  ]

  for (const [path, content] of instanceFiles) {
    if (await Bun.file(path).exists()) {
      writeInstanceFilesResult.skipped.push(path)
    } else {
      await writeFileAtomic(path, content)
      writeInstanceFilesResult.written.push(path)
    }
  }

  return writeInstanceFilesResult
}
