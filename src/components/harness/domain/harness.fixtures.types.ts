import type { PermissionOption } from '@agentclientprotocol/sdk'

/**
 * Where the test agent names the tool of a call it reports before it asks: beside the call, as
 * Claude Code does, in the name of the call, as opencode does, or nowhere, so that the title of the
 * request is all there is.
 */
export const ToolNaming = {
  Meta: 'meta',
  Name: 'name',
  None: 'none',
} as const

export type ToolNaming = (typeof ToolNaming)[keyof typeof ToolNaming]

export interface AskForToolInput {
  options: Pick<PermissionOption, 'kind'>[]
  toolName?: string
  toolNaming: ToolNaming
}
