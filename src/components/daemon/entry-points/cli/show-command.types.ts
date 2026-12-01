import type { ShowTicketInput } from '../../domain/show-ticket-use-case.types'

export interface ShowCommandInput extends Pick<ShowTicketInput, 'projectDir' | 'ticketExternalId'> {
  options: Record<string, unknown>
}
