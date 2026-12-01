import { formatTicketDetails } from '../../domain/format-ticket-details-service'
import { showTicket } from '../../domain/show-ticket-use-case'
import type { ShowCommandInput } from './show-command.types'
import { showOptionsSchema } from './show-command-schema'

export const showCommand = async ({ options, projectDir, ticketExternalId }: ShowCommandInput) => {
  const { json: shouldPrintJson } = showOptionsSchema.parse(options)
  const ticketDetails = await showTicket({ now: Date.now(), projectDir, ticketExternalId })

  console.info(
    shouldPrintJson
      ? JSON.stringify(ticketDetails, undefined, 2)
      : formatTicketDetails(ticketDetails)
  )
}
