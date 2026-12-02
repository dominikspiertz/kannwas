import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { CommandInputError } from './parser.errors'

describe('parser.errors', () => {
  describe('CommandInputError', () => {
    it('tells the message of each issue the schema found, one per line', () => {
      const { error = new z.ZodError([]) } = z
        .object({
          area: z.string({ error: 'The area must be text.' }),
          json: z.boolean({ error: 'The flag must be a switch.' }),
        })
        .safeParse({})

      const commandInputError = new CommandInputError(error)

      expect(commandInputError.message).toBe('The area must be text.\nThe flag must be a switch.')
    })
  })
})
