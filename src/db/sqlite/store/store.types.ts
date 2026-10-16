import type { resolveDbPath } from '../../../shared/utils'
import type { openDb } from '../open'

export type Store = ReturnType<typeof openDb>

export type StoreLocator = Parameters<typeof resolveDbPath>[0]
