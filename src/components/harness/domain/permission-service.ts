import type { RequestPermissionRequest, RequestPermissionResponse } from '@agentclientprotocol/sdk'
import { Glob } from 'bun'
import type { ApprovePermissionInput } from './permission-service.types'

const isMcpToolGranted = ({ toolName, tools }: Omit<ApprovePermissionInput, 'options'>) => {
  if (!toolName?.startsWith('mcp__')) {
    return false
  }

  if (tools.includes(toolName)) {
    return true
  }

  const [, server, tool, ...rest] = toolName.split('__')

  // `mcp__foo__bar__get` may also be the tool `get` of a server `foo__bar`.
  if (!tool || tool.startsWith('_') || rest.length > 0) {
    return false
  }

  const serverGrant = `mcp__${server}`

  return tools.some(
    grant =>
      grant === serverGrant ||
      (grant.startsWith(`${serverGrant}__`) && new Glob(grant).match(toolName))
  )
}

/**
 * Approves one request for an MCP tool the agent file grants.
 */
export const approvePermission = ({
  options,
  ...request
}: ApprovePermissionInput): RequestPermissionResponse | undefined => {
  const approval = options.find(({ kind }) => kind === 'allow_once')

  if (approval && isMcpToolGranted(request)) {
    return { outcome: { optionId: approval.optionId, outcome: 'selected' } }
  }
}

/**
 * Refuses one request, or cancels it when the harness offers no refusal.
 */
export const refusePermission = ({
  options,
}: Pick<RequestPermissionRequest, 'options'>): RequestPermissionResponse => {
  const refusal = options.find(({ kind }) => kind === 'reject_once')

  if (!refusal) {
    return { outcome: { outcome: 'cancelled' } }
  }

  return { outcome: { optionId: refusal.optionId, outcome: 'selected' } }
}
