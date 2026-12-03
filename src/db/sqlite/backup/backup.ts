import { Glob } from 'bun'
import { lastPathSegmentPattern } from '../../../shared/utils'
import type { Store } from '../store/store.types'

const backupsKept = 3

/**
 * Copies the store into `backups/` beside it and removes all but the newest copies. The file
 * names start with `project.db`, so the `.gitignore` of the project already keeps them out. `VACUUM INTO`
 * writes a sound file while the store is in use, which a file copy does not.
 */
export const createBackup = async (db: Store, now: number) => {
  const backupsDir = db.$client.filename.replace(lastPathSegmentPattern, 'backups')
  const backupPath = `${backupsDir}/project.db.${now}.bak`

  await Bun.$`mkdir -p ${backupsDir}`
  db.$client.run('VACUUM INTO ?', [backupPath])

  // The file names carry the time, so the sorted names are the order of the copies.
  const backupNames = await Array.fromAsync(new Glob('project.db.*.bak').scan({ cwd: backupsDir }))
  const oldBackupPaths = backupNames
    .toSorted()
    .slice(0, -backupsKept)
    .map(name => `${backupsDir}/${name}`)

  if (oldBackupPaths.length > 0) {
    await Bun.$`rm -f ${oldBackupPaths}`
  }

  return backupPath
}
