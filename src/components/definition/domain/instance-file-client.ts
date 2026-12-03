import { Glob } from 'bun'
import {
  appCommandName,
  assetsDir,
  resolveInstanceDir,
  writeFileAtomic,
} from '../../../shared/utils'
import type {
  FindCreatedInstanceEntriesInput,
  ScanInstanceDirInput,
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

/**
 * Nothing when the instance directory does not exist.
 */
const scanInstanceDir = async ({ onlyFiles, pattern, projectDir }: ScanInstanceDirInput) => {
  try {
    return await Array.fromAsync(
      new Glob(pattern).scan({ cwd: resolveInstanceDir(projectDir), dot: true, onlyFiles })
    )
  } catch (error) {
    const isDirMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'

    if (isDirMissing) {
      return
    }

    throw error
  }
}

export const removeInstanceFiles = async (written: WriteInstanceFilesResult['written']) => {
  // the last file written is config.yaml, the marker, so it goes first
  const removalOrder = written.toReversed()

  if (removalOrder.length > 0) {
    await Bun.$`rm -f ${removalOrder}`
  }
}

/**
 * The names of the entries directly in the instance directory: files, folders and links, a dangling
 * link too. Nothing when the directory does not exist.
 */
export const listInstanceEntries = async (projectDir: WriteInstanceFilesInput['projectDir']) =>
  await scanInstanceDir({ onlyFiles: false, pattern: '*', projectDir })

export const listInstanceFiles = async (projectDir: WriteInstanceFilesInput['projectDir']) =>
  (await scanInstanceDir({ onlyFiles: true, pattern: '**/*', projectDir })) ?? []

/**
 * The paths of what init created in the instance directory, to remove in this order: the files it
 * wrote, the last one (the config marker) first, then every other entry the list taken before does
 * not hold, by name, so the order does not depend on how the file system lists a directory. A new
 * folder stands for the files in it, and a new instance directory for everything.
 * An entry another process creates after the list was taken is named too: nothing else writes
 * there before a config exists.
 */
export const findCreatedInstanceEntries = async ({
  instanceEntries,
  projectDir,
  written,
}: FindCreatedInstanceEntriesInput) => {
  const instanceDir = resolveInstanceDir(projectDir)

  const currentEntries = await listInstanceEntries(projectDir)

  // without a list from before, or with the directory gone, it is the directory that init owns
  if (!(instanceEntries && currentEntries)) {
    return [instanceDir]
  }

  const newEntries = currentEntries
    .filter(entry => !instanceEntries.includes(entry))
    .toSorted()
    .map(entry => `${instanceDir}/${entry}`)
  const writtenFiles = written
    .toReversed()
    .filter(path => !newEntries.some(entry => path.startsWith(`${entry}/`)))

  return [...writtenFiles, ...newEntries.filter(entry => !writtenFiles.includes(entry))]
}

export const removeInstanceEntries = async (
  createdEntries: Awaited<ReturnType<typeof findCreatedInstanceEntries>>
) => {
  if (createdEntries.length > 0) {
    await Bun.$`rm -rf ${createdEntries}`
  }
}

export const writeInstanceFiles = async ({ configText, projectDir }: WriteInstanceFilesInput) => {
  const instanceDir = resolveInstanceDir(projectDir)
  const writeInstanceFilesResult: WriteInstanceFilesResult = { skipped: [], written: [] }

  // config.yaml goes last: its presence is the marker that init finished
  const instanceFiles: Parameters<typeof writeFileAtomic>[] = [
    [`${instanceDir}/schema/${appCommandName}.schema.json`, renderSchemaFile()],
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
