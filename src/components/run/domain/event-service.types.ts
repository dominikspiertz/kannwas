import type { Event } from '../../../db'

export type CreateEventPayloadResult = Pick<Event, 'kind' | 'payload'> | undefined
