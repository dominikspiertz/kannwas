import { assetsDir, resolveInstanceDir, writeFileAtomic } from '../../shared/utils'
import { renderConfigFile } from './config-file-service'
import type { WriteInstanceInput, WriteInstanceResult } from './instance.types'
import { renderSchemaFile } from './schema-file-service'

export const writeInstance = async ({ projectDir, ...config }: WriteInstanceInput) => {
  const instanceDir = resolveInstanceDir(projectDir)
  const writeInstanceResult: WriteInstanceResult = { skipped: [], written: [] }

  // config.yaml goes last: its presence is the marker that init finished
  const files: Parameters<typeof writeFileAtomic>[] = [
    [`${instanceDir}/schema/kannwas.schema.json`, renderSchemaFile()],
    [`${instanceDir}/.gitignore`, await Bun.file(`${assetsDir}/.gitignore`).text()],
    [`${instanceDir}/config.yaml`, renderConfigFile(config)],
  ]

  for (const [path, content] of files) {
    if (await Bun.file(path).exists()) {
      writeInstanceResult.skipped.push(path)
    } else {
      await writeFileAtomic(path, content)
      writeInstanceResult.written.push(path)
    }
  }

  return writeInstanceResult
}
