import { runInitCommand } from '../components/definition'
import { runParser } from './parser'

// TEMPORARY: the board adapter does not exist yet, so init gets a fixed board and its statuses
const board = { adapter: 'backlog-md' }
const statuses = ['To Do', 'In Progress', 'Done']

export const runCli = async () => {
  const commands = {
    init: async () =>
      runInitCommand({ board, now: Date.now(), projectDir: process.cwd(), statuses }),
  }

  return await runParser({ argv: Bun.argv, commands })
}
