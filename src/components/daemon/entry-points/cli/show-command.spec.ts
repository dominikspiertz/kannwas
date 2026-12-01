import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import * as ShowTicketUseCase from '../../domain/show-ticket-use-case'
import { createTestTicketDetails } from '../../domain/ticket-details.fixtures'
import { showCommand } from './show-command'

const projectDir = '/project'
const ticketExternalId = 'TASK-1'

describe('show-command', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
    spyOn(console, 'info').mockReturnValue()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('showCommand', () => {
    it('asks the flow for the ticket by its id on the board', async () => {
      const showTicket = spyOn(ShowTicketUseCase, 'showTicket')
      showTicket.mockResolvedValueOnce(createTestTicketDetails())

      await showCommand({ options: {}, projectDir, ticketExternalId })

      expect(showTicket).toHaveBeenNthCalledWith(1, { now, projectDir, ticketExternalId })
    })

    it('prints the details as JSON', async () => {
      const ticketDetails = createTestTicketDetails()
      spyOn(ShowTicketUseCase, 'showTicket').mockResolvedValueOnce(ticketDetails)

      await showCommand({ options: { json: true }, projectDir, ticketExternalId })

      expect(console.info).toHaveBeenNthCalledWith(1, JSON.stringify(ticketDetails, undefined, 2))
    })

    it('prints the details as text without --json', async () => {
      const ticketDetails = createTestTicketDetails()
      spyOn(ShowTicketUseCase, 'showTicket').mockResolvedValueOnce(ticketDetails)

      await showCommand({ options: {}, projectDir, ticketExternalId })

      expect(console.info).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining(ticketDetails.condition)
      )
    })
  })
})
