import { checkStoreIntegrity, closeStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { convertToError } from '../../../shared/utils'
import { inspectStore, StoreState } from '../../definition'
import { describeIntegrity, describeUnusableStore } from './describe-store-service'
import type { CheckInput } from './doctor.types'

const readIntegrityFindings = (projectDir: FilePath) => {
  const store = openStore(projectDir, { readOnly: true })

  try {
    return checkStoreIntegrity(store)
  } catch (cause) {
    // a page too damaged to read makes SQLite throw instead of listing what it found
    return [convertToError(cause).message]
  } finally {
    closeStore(store)
  }
}

/**
 * Reads the store without writing it, so a writer does not hold it up and it works with no daemon.
 */
export const checkStore = async ({ projectDir }: CheckInput) => {
  const inspectStoreResult = await inspectStore(projectDir, { readOnly: true })

  if (inspectStoreResult.state !== StoreState.Ready) {
    return describeUnusableStore(inspectStoreResult)
  }

  return describeIntegrity(readIntegrityFindings(projectDir))
}
