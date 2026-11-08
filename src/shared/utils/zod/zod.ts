import { YAML } from 'bun'
import parseDuration from 'parse-duration'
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

/**
 * Duration text with a unit, such as 15m or 2h. A bare number is milliseconds to parse-duration and
 * a negative one parses, so both are refused here.
 */
export const durationSchema = z
  .string()
  .refine(value => Number.isNaN(Number(value)), {
    error: ({ input }) => `"${input}" has no unit. Write 15m, 2h or 30s.`,
  })
  .refine(value => (parseDuration(value) ?? 0) > 0, {
    error: ({ input }) => `"${input}" is not a positive duration.`,
  })

/**
 * The milliseconds of a duration that `durationSchema` accepted. Config and agent files are
 * validated when they are read, so a text this refuses is a defect, not a user error.
 */
export const convertDurationToMs = (duration: string) => {
  const milliseconds = parseDuration(duration)

  if (!milliseconds || milliseconds <= 0) {
    throw new Error(`"${duration}" is not a positive duration.`)
  }

  return milliseconds
}
