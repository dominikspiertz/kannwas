import type { locateStore } from '../../../db'

export interface ExplainStoreFailureInput {
  cause: unknown
  storeLocation: ReturnType<typeof locateStore>
}
