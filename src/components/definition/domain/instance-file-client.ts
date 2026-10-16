import { Glob } from 'bun'
import { assetsDir, resolveInstanceDir, writeFileAtomic } from '../../../shared/utils'
import type {
  WriteInstanceFilesInput,
  WriteInstanceFilesResult,
} from './instance-file-client.types'
import { renderSchemaFile } from './schema-file-service'

const writeMissingFiles = async (
  instanceFiles: Parameters<typeof writeFileAtomic>[],
  writeInstanceFilesResult: WriteInstanceFilesResult
) => {
  for (const [path, content] of instanceFiles) {
    if (await Bun.file(path).exists()) {
      writeInstanceFilesResult.skipped.push(path)
    } else {
      await writeFileAtomic(path, content)
      writeInstanceFilesResult.written.push(path)
    }
  }
}

export const removeInstanceFiles = async (written: WriteInstanceFilesResult['written']) => {
  // the last file written is config.yaml, the marker, so it goes first
  const removalOrder = written.toReversed()

  if (removalOrder.length > 0) {
    await Bun.$`rm -f ${removalOrder}`
  }
}

export const removeInstanceDir = async (projectDir: WriteInstanceFilesInput['projectDir']) => {
  await Bun.$`rm -rf ${resolveInstanceDir(projectDir)}`
}

export const writeInstanceFiles = async ({ configText, projectDir }: WriteInstanceFilesInput) => {
  const instanceDir = resolveInstanceDir(projectDir)
  const writeInstanceFilesResult: WriteInstanceFilesResult = { skipped: [], written: [] }

  // config.yaml goes last: its presence is the marker that init finished
  const instanceFiles: Parameters<typeof writeFileAtomic>[] = [
    [`${instanceDir}/schema/kannwas.schema.json`, renderSchemaFile()],
    [`${instanceDir}/.gitignore`, await Bun.file(`${assetsDir}/.gitignore`).text()],
    [`${instanceDir}/config.yaml`, configText],
  ]

  try {
    await writeMissingFiles(instanceFiles, writeInstanceFilesResult)
  } catch (error) {
    await removeInstanceFiles(writeInstanceFilesResult.written)

    throw error
  }

  return writeInstanceFilesResult
}

export const listInstanceFiles = async (projectDir: WriteInstanceFilesInput['projectDir']) => {
  try {
    return await Array.fromAsync(
      new Glob('**/*').scan({ cwd: resolveInstanceDir(projectDir), dot: true })
    )
  } catch (error) {
    const isDirMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'

    if (isDirMissing) {
      return []
    }

    throw error
  }
}
