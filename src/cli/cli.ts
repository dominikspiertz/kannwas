import { runInitCommand } from '../components/definition'
import { runParser } from './parser'

export const runCli = async () => {
  const commands = {
    init: async () => runInitCommand({ now: Date.now(), projectDir: process.cwd() }),
  }

  return await runParser({ argv: Bun.argv, commands })
}
