import type { RequestPermissionRequest } from '@agentclientprotocol/sdk'
import type { AgentSetup } from './harness.types'

export interface ApprovePermissionInput
  extends Pick<RequestPermissionRequest, 'options'>,
    Pick<AgentSetup, 'tools'> {
  toolName?: string
}
