import { z } from 'zod'
import { appName, durationSchema } from '../../../shared/utils'
import { AgentProviderId } from '../../agent'
import { AgentWorkspace } from './agent.types'

export const agentSchema = z.strictObject({
  id: z.string().min(1).describe('The key a stage names in config.yaml. Stored as run.agent.'),
  maxTurns: z.int().min(1).optional().describe('Overrides policy.runs.maxTurns.'),
  model: z.string().min(1).describe('Never defaulted: it is the expensive choice.'),
  name: z
    .string()
    .min(1)
    .optional()
    .describe(
      `The display name. It signs the reports of the agent on the board; ${appName} signs them when it is absent.`
    ),
  provider: z.enum(AgentProviderId).describe('The harness that runs this agent.'),
  timeout: durationSchema.optional().describe('Overrides policy.runs.timeout.'),
  tools: z
    .array(z.string().min(1))
    .describe('Grants in the provider spelling. Required, even empty.'),
  workspace: z.enum(AgentWorkspace).default(AgentWorkspace.Repo).describe('Where the stage runs.'),
})

/**
 * What can be read of an agent file whose other fields are wrong, so the problem can be reported for its agent.
 */
export const agentIdSchema = z.object({ id: agentSchema.shape.id })
