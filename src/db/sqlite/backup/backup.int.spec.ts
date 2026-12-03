import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { closeStore, migrateStore, openStore } from '../store/store'
import { createBackup } from './backup'

const firstBackupAt = 1000
const secondBackupAt = 2000
const thirdBackupAt = 3000
const fourthBackupAt = 4000

describe('backup', () => {
  let projectDir: FilePath
  let store: ReturnType<typeof openStore>

  beforeEach(async () => {
    projectDir = createTempDir()
    await Bun.write(`${projectDir}/.kannwas/keep`, '')
    store = openStore(projectDir)
    await migrateStore(store)
  })

  afterEach(async () => {
    closeStore(store)
    await destroyTempDir(projectDir)
  })

  describe('createBackup', () => {
    it('names the backup for the time it was taken', async () => {
      const backupPath = await createBackup(store, firstBackupAt)

      expect(backupPath).toBe(`${projectDir}/.kannwas/backups/project.db.${firstBackupAt}.bak`)
    })

    it('keeps only the newest three backups', async () => {
      for (const now of [firstBackupAt, secondBackupAt, thirdBackupAt, fourthBackupAt]) {
        await createBackup(store, now)
      }

      const backupNames = await Array.fromAsync(
        new Glob('*.bak').scan({ cwd: `${projectDir}/.kannwas/backups` })
      )

      expect(backupNames.toSorted()).toEqual([
        `project.db.${secondBackupAt}.bak`,
        `project.db.${thirdBackupAt}.bak`,
        `project.db.${fourthBackupAt}.bak`,
      ])
    })
  })
})
