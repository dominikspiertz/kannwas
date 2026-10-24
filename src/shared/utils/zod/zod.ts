import { YAML } from 'bun'
import { z } from 'zod'

/**
 * JSON text in, the parsed document out. Bad syntax becomes a schema issue instead of a throw.
 */
export const jsonTextSchema = z.string().transform((text, context) => {
  try {
    return JSON.parse(text)
  } catch (error) {
    if (error instanceof SyntaxError) {
      context.issues.push({ code: 'custom', input: text, message: error.message })

      return z.NEVER
    }

    throw error
  }
})

/**
 * YAML text in, the parsed document out. Bad syntax becomes a schema issue instead of a throw.
 */
export const yamlTextSchema = z.string().transform((text, context) => {
  try {
    return YAML.parse(text)
  } catch (error) {
    if (error instanceof SyntaxError) {
      context.issues.push({ code: 'custom', input: text, message: error.message })

      return z.NEVER
    }

    throw error
  }
})
