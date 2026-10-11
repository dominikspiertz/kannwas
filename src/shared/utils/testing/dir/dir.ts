import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import type { CreateTempDir, DestroyTempDir } from './dir.types'

export const createTempDir: CreateTempDir = () => mkdtempSync(`${tmpdir()}/kannwas-`)

export const destroyTempDir: DestroyTempDir = async tempDir => {
  await Bun.$`rm -rf ${tempDir}`
}
