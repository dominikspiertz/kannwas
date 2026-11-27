import type { ToolCallUpdate } from '@agentclientprotocol/sdk'
import { claudeCodeToolSchema } from './tool-call-schema'

/**
 * The name of the tool a tool call is for, where the harness puts it beside the call. Claude Code
 * does, and titles the call with what it does instead, such as the command line of Bash.
 */
export const readToolName = ({ _meta }: Pick<ToolCallUpdate, '_meta'>) =>
  claudeCodeToolSchema.safeParse(_meta).data?.claudeCode.toolName
