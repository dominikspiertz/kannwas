import { migrate, openDb } from '../../../../../db/sqlite'
import { createTempDir, destroyTempDir } from '../../dir'
import type { CreateDb, DestroyDb } from './sqlite.types'

export const createDb: CreateDb = () => {
  const tempDir = createTempDir()
  const db = openDb(`${tempDir}/kannwas.db`)
  migrate(db)

  return { db, tempDir }
}

export const destroyDb: DestroyDb = async ({ db, tempDir }) => {
  db.$client.close()
  await destroyTempDir(tempDir)
}
