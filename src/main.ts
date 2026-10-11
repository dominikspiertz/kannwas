import { intro, log, outro } from '@clack/prompts'
import { migrate, openDb } from './db/sqlite'
import { resolveDbPath } from './shared/utils'

intro('kannwas')

log.step('opening database')
const db = openDb(resolveDbPath(process.cwd()))

log.step('migrating database')
migrate(db)

outro('startup complete')
