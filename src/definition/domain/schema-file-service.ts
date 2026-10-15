import { z } from 'zod'
import { configSchema } from './config-schema'

export const renderSchemaFile = () =>
  JSON.stringify(z.toJSONSchema(configSchema, { io: 'input' }), null, 2).concat('\n')
