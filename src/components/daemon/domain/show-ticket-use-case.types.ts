import type { Ticket } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { LoadedDefinition } from '../../definition'

export interface ShowTicketInput {
  now: number
  projectDir: FilePath
  ticketExternalId: Ticket['externalId']
}

export interface CreateTicketConditionInput
  extends LoadedDefinition,
    Pick<ShowTicketInput, 'now'> {}
