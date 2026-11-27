import type { PermissionOption } from '@agentclientprotocol/sdk'

export interface AskForBashInput {
  /**
   * Whether the test agent names the tool beside its tool call, as Claude Code does, and titles the
   * call with the command line. Without it, the title is all there is.
   */
  hasToolName: boolean
  options: Pick<PermissionOption, 'kind'>[]
}
