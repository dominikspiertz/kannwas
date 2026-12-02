import type { ShowTicketInput } from '../../domain/show-ticket-use-case.types'
import type { ShowCommandValues } from './show-command-schema.types'

export interface ShowCommandInput
  extends Pick<ShowTicketInput, 'projectDir' | 'ticketExternalId'>,
    Pick<ShowCommandValues, 'json'> {}
