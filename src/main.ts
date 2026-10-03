import { intro, log, outro } from '@clack/prompts'
import { migrate, openDb } from './db/sqlite'

intro('kannwas')

log.step('opening database')
const db = openDb(`${process.cwd()}/.kannwas/project.db`)

log.step('migrating database')
migrate(db)

outro('startup complete')
