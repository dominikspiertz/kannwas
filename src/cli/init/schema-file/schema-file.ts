import { z } from 'zod'
import { configSchema } from '../../../definition'

export const renderSchemaFile = () =>
  JSON.stringify(z.toJSONSchema(configSchema, { io: 'input' }), null, 2).concat('\n')
