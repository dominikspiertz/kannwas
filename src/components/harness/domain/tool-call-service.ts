import type { ToolCallUpdate } from '@agentclientprotocol/sdk'
import type { ToolDeniedEvent } from './harness.types'
import { claudeCodeToolSchema } from './tool-call-schema'

/**
 * The name of the tool a tool call is for: opencode puts it in the name of the call, Claude Code
 * beside the call, and titles the call with what it does.
 */
export const readToolName = ({ _meta, name }: Pick<ToolCallUpdate, '_meta' | 'name'>) =>
  name || claudeCodeToolSchema.safeParse(_meta).data?.claudeCode.toolName

/**
 * A refused tool call, by the name of its tool, or by its title or id where the harness names none.
 */
export const createToolDeniedEvent = (
  { title, toolCallId }: Pick<ToolCallUpdate, 'title' | 'toolCallId'>,
  toolName: string | undefined
): ToolDeniedEvent => ({
  ...(title ? { title } : {}),
  sessionUpdate: 'tool_denied',
  tool: toolName ?? title ?? toolCallId,
  toolCallId,
})
