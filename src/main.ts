import { runCli } from './cli'
import { runInitCommand } from './components/definition'

// TEMPORARY: the board adapter does not exist yet, so init gets a fixed board and its statuses
const board = { adapter: 'backlog-md' }
const statuses = ['To Do', 'In Progress', 'Done']

const commands = {
  init: async () => runInitCommand({ board, now: Date.now(), projectDir: process.cwd(), statuses }),
}

process.exitCode = await runCli({ argv: Bun.argv, commands })
