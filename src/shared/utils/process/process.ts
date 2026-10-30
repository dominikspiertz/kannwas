import { convertToError } from '../error'

const missingProcessCode = 'ESRCH'
const foreignProcessCode = 'EPERM'

const readErrorCode = (error: unknown) => {
  const thrown = convertToError(error)

  return 'code' in thrown ? thrown.code : undefined
}

/**
 * A process of another user counts as alive: it exists, and only the right to signal it is missing.
 */
export const isProcessAlive = (pid: number) => {
  try {
    // Signal 0 sends nothing: the OS only checks that the process exists.
    process.kill(pid, 0)

    return true
  } catch (error) {
    return readErrorCode(error) === foreignProcessCode
  }
}

/**
 * Asks the process to stop. Returns false for a process of another user, which may not be signalled,
 * and true when the signal went out or the process was already gone.
 */
export const terminateProcess = (pid: number) => {
  try {
    process.kill(pid, 'SIGTERM')

    return true
  } catch (error) {
    return readErrorCode(error) === missingProcessCode
  }
}
