import { readBacklogMdConfigFile } from './backlog-md-config-client'
import { parseBacklogMdConfig } from './backlog-md-config-service'
import { BacklogMdConfigState } from './backlog-md-config-service.types'
import type { Board } from './board.types'
import { BoardSourceState } from './board.types'

const inspectSource: Board['inspectSource'] = async projectDir => {
  const configFile = await readBacklogMdConfigFile(projectDir)

  if (!configFile) {
    return {
      hint: 'Run "backlog init" first, or run kannwas from the directory that holds it.',
      state: BoardSourceState.Missing,
    }
  }

  const parseBacklogMdConfigResult = parseBacklogMdConfig(configFile.text)

  if (parseBacklogMdConfigResult.state === BacklogMdConfigState.Invalid) {
    return {
      message: `${configFile.path}: ${parseBacklogMdConfigResult.message}`,
      state: BoardSourceState.Invalid,
    }
  }

  return { state: BoardSourceState.Found, statuses: parseBacklogMdConfigResult.statuses }
}

export const backlogMdBoard: Board = {
  inspectSource,
  name: 'backlog-md',
  tool: {
    executable: 'backlog',
    /**
     * v1.48.0 made acceptance-criteria edits deterministic (--clear-ac, replace semantics).
     */
    minimumVersion: '1.48.0',
  },
}
