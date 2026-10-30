import { readBacklogMdConfigFile } from './backlog-md-config-client'
import { parseBacklogMdConfig } from './backlog-md-config-service'
import { BacklogMdConfigState } from './backlog-md-config-service.types'
import { parseBacklogMdTaskList } from './backlog-md-task-service'
import { BacklogMdTaskListState } from './backlog-md-task-service.types'
import { BoardUnavailableError } from './board.errors'
import type { Board, BoardTool } from './board.types'
import { BoardProblem, BoardSourceState } from './board.types'
import { runTool } from './tool-client'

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

const tool: BoardTool = {
  executable: 'backlog',
  /**
   * v1.48.0 made acceptance-criteria edits deterministic (--clear-ac, replace semantics); v1.49.0 added --json to the read commands.
   */
  minimumVersion: '1.49.0',
}

const name = 'backlog-md'

const snapshot: Board['snapshot'] = async projectDir => {
  const source = await inspectSource(projectDir)

  if (source.state === BoardSourceState.Missing) {
    throw new BoardUnavailableError({
      boardName: name,
      hint: source.hint,
      problem: BoardProblem.SourceMissing,
    })
  }

  if (source.state === BoardSourceState.Invalid) {
    throw new BoardUnavailableError({
      boardName: name,
      message: source.message,
      problem: BoardProblem.SourceInvalid,
    })
  }

  const runToolResult = await runTool({
    args: ['task', 'list', '--json'],
    executable: tool.executable,
    projectDir,
  })

  if (!runToolResult.hasRun) {
    throw new BoardUnavailableError({
      message: runToolResult.message,
      problem: BoardProblem.ToolBroken,
      tool,
    })
  }

  if (runToolResult.exitCode !== 0) {
    throw new BoardUnavailableError({
      message: runToolResult.stderr.trim() || `exit code ${runToolResult.exitCode}`,
      problem: BoardProblem.ToolBroken,
      tool,
    })
  }

  const parseBacklogMdTaskListResult = parseBacklogMdTaskList(runToolResult.stdout)

  if (parseBacklogMdTaskListResult.state === BacklogMdTaskListState.Invalid) {
    throw new BoardUnavailableError({
      message: `"${tool.executable} task list --json" printed something else than expected: ${parseBacklogMdTaskListResult.message}`,
      problem: BoardProblem.ToolBroken,
      tool,
    })
  }

  return parseBacklogMdTaskListResult.tickets
}

export const backlogMdBoard: Board = { inspectSource, name, snapshot, tool }
