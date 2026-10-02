import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  out: './src/db/sqlite/migrations',
  schema: './src/db/sqlite/schema',
})
