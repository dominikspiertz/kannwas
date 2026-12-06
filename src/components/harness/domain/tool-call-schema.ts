import { z } from 'zod'

export const claudeCodeToolSchema = z.object({ claudeCode: z.object({ toolName: z.string() }) })
