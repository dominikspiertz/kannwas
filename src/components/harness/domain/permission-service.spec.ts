import { describe, expect, it } from 'bun:test'
import { refusePermission } from './permission-service'

describe('permission-service', () => {
  describe('refusePermission', () => {
    it('selects the option that refuses this request', () => {
      const response = refusePermission({
        options: [
          { kind: 'allow_once', name: 'Allow', optionId: 'yes' },
          { kind: 'reject_once', name: 'Skip', optionId: 'no' },
        ],
      })

      expect(response).toEqual({ outcome: { optionId: 'no', outcome: 'selected' } })
    })

    it('does not take the option that refuses for good', () => {
      const response = refusePermission({
        options: [{ kind: 'reject_always', name: 'Never', optionId: 'always' }],
      })

      expect(response).toEqual({ outcome: { outcome: 'cancelled' } })
    })

    it('cancels the request when nothing on offer refuses it', () => {
      const response = refusePermission({
        options: [{ kind: 'allow_once', name: 'Allow', optionId: 'yes' }],
      })

      expect(response).toEqual({ outcome: { outcome: 'cancelled' } })
    })
  })
})
