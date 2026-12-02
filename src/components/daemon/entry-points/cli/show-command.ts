import { formatTicketDetails } from '../../domain/format-ticket-details-service'
import { showTicket } from '../../domain/show-ticket-use-case'
import type { ShowCommandInput } from './show-command.types'

export const showCommand = async ({
  json: shouldPrintJson,
  projectDir,
  ticketExternalId,
}: ShowCommandInput) => {
  const ticketDetails = await showTicket({ now: Date.now(), projectDir, ticketExternalId })

  console.info(
    shouldPrintJson
      ? JSON.stringify(ticketDetails, undefined, 2)
      : formatTicketDetails(ticketDetails)
  )
}
