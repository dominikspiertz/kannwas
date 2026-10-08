import { migrate, openDb } from '../../../../../db/sqlite'
import { createTempDir, destroyTempDir } from '../../dir'
import type { CreateDb, DestroyDb } from './sqlite.types'

export const createDb: CreateDb = () => {
  const dir = createTempDir()
  const db = openDb(`${dir}/kannwas.db`)
  migrate(db)

  return { db, dir }
}

export const destroyDb: DestroyDb = async ({ db, dir }) => {
  db.$client.close()
  await destroyTempDir(dir)
}
