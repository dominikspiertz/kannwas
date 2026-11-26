import type { CommandVerb } from '../../../db'

/**
 * The verbs a person gives for one ticket from the command line.
 */
export type TicketCommandVerb = typeof CommandVerb.Cancel | typeof CommandVerb.Run
