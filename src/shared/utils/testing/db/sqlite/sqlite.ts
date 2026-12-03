import { migrate, openDb } from '../../../../../db/sqlite'
import { appCommandName } from '../../../app'
import { createTempDir, destroyTempDir } from '../../dir'
import type { CreateDb, DestroyDb } from './sqlite.types'

export const createDb: CreateDb = () => {
  const tempDir = createTempDir()
  const db = openDb(`${tempDir}/${appCommandName}.db`)
  migrate(db)

  return { db, tempDir }
}

export const destroyDb: DestroyDb = async ({ db, tempDir }) => {
  db.$client.close()
  await destroyTempDir(tempDir)
}
