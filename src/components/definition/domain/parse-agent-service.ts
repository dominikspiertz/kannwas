import matter from '@11ty/gray-matter'
import { z } from 'zod'
import { yamlTextSchema } from '../../../shared/utils'
import type { ParseAgentFileResult } from './agent.types'
import { AgentFileState } from './agent.types'
import type { ReadableAgentFile } from './agent-file-client.types'
import { agentIdSchema, agentSchema } from './agent-schema'

export const parseAgentFile = (agentText: ReadableAgentFile['text']): ParseAgentFileResult => {
  const { content: agentPrompt, data } = matter(agentText, {
    engines: {
      yaml: (text: string) => ({ text }),
    },
  })
  const frontmatter: unknown = data.text

  if (typeof frontmatter !== 'string' || frontmatter.trim() === '') {
    const message = 'The file must start with a frontmatter block between two --- lines'

    return { issues: [{ message, path: '' }], state: AgentFileState.Invalid }
  }

  const {
    data: document,
    error: yamlError,
    success: isYamlReadable,
  } = yamlTextSchema.safeParse(frontmatter)

  if (!isYamlReadable) {
    const issues = yamlError.issues.map(({ message }) => ({ message, path: '' }))

    return { issues, state: AgentFileState.Invalid }
  }

  const {
    data: agent,
    error: schemaError,
    success: isSchemaValid,
  } = agentSchema.safeParse(document)

  if (!isSchemaValid) {
    const issues = schemaError.issues.map(({ message, path }) => ({
      message,
      path: z.core.toDotPath(path),
    }))
    const { data: agentId, success: hasId } = agentIdSchema.safeParse(document)

    return { ...(hasId ? agentId : {}), issues, state: AgentFileState.Invalid }
  }

  return { agent, agentPrompt, state: AgentFileState.Loaded }
}
