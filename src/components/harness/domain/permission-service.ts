import type { RequestPermissionRequest, RequestPermissionResponse } from '@agentclientprotocol/sdk'

/**
 * The answer to a permission request. The agent file grants its tools before the run starts, so a
 * request that still arrives is for a tool it did not grant: refuse it. Both harnesses offer a
 * refusal of this one request, and ask again for the next tool, so each refusal is reported. An
 * agent that offers no refusal at all gets the request cancelled.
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
