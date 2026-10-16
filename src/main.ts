import { intro, log, outro } from '@clack/prompts'
import { migrateStore, openStore } from './db'

intro('kannwas')

log.step('opening the store')
const store = openStore(process.cwd())

log.step('migrating the store')
migrateStore(store)

outro('startup complete')
