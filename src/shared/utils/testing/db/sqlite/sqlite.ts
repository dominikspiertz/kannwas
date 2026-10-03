import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { migrate, openDb } from '../../../../../db/sqlite'
import type { CreateDb, DestroyDb } from './sqlite.types'

export const createDb: CreateDb = () => {
  const dir = mkdtempSync(`${tmpdir()}/kannwas-`)
  const db = openDb(`${dir}/kannwas.db`)
  migrate(db)

  return { db, dir }
}

export const destroyDb: DestroyDb = async ({ db, dir }) => {
  db.$client.close()
  await Bun.$`rm -rf ${dir}`
}
