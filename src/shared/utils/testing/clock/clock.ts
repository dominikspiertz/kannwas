import { setSystemTime } from 'bun:test'
import type { AdvanceClock, FreezeClock, RestoreClock } from './clock.types'

const frozenDate = new Date('1998-11-23T00:00:00.000Z')

export const freezeClock: FreezeClock = () => {
  setSystemTime(frozenDate)

  return Date.now()
}

export const advanceClock: AdvanceClock = ms => {
  setSystemTime(new Date(Date.now() + ms))

  return Date.now()
}

export const restoreClock: RestoreClock = () => setSystemTime()
