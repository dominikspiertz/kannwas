import type { Ticket } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { ResolvedConfig } from '../../definition'

export interface ShowTicketInput {
  now: number
  projectDir: FilePath
  ticketExternalId: Ticket['externalId']
}

export interface CreateTicketConditionInput extends Pick<ShowTicketInput, 'now'> {
  config: ResolvedConfig
}
