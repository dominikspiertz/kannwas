import { assetsDir, writeFileAtomic } from '../../../shared/utils'
import { renderConfigFile } from '../config-file'
import { renderSchemaFile } from '../schema-file'
import type { WriteInstanceInput, WriteInstanceResult } from './instance.types'

export const writeInstance = async ({ root, ...config }: WriteInstanceInput) => {
  const dir = `${root}/.kannwas`
  const result: WriteInstanceResult = { skipped: [], written: [] }

  // config.yaml goes last: its presence is the marker that init finished
  const files: Parameters<typeof writeFileAtomic>[] = [
    [`${dir}/schema/kannwas.schema.json`, renderSchemaFile()],
    [`${dir}/.gitignore`, await Bun.file(`${assetsDir}/.gitignore`).text()],
    [`${dir}/config.yaml`, renderConfigFile(config)],
  ]

  for (const [path, content] of files) {
    if (await Bun.file(path).exists()) {
      result.skipped.push(path)
    } else {
      await writeFileAtomic(path, content)
      result.written.push(path)
    }
  }

  return result
}
