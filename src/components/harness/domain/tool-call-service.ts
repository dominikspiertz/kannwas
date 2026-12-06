import type { ToolCallUpdate } from '@agentclientprotocol/sdk'
import { claudeCodeToolSchema } from './tool-call-schema'

/**
 * The name of the tool a tool call is for: opencode puts it in the name of the call, Claude Code
 * beside the call, and titles the call with what it does.
 */
export const readToolName = ({ _meta, name }: Pick<ToolCallUpdate, '_meta' | 'name'>) =>
  name || claudeCodeToolSchema.safeParse(_meta).data?.claudeCode.toolName
