export type FreezeClock = () => number
export type AdvanceClock = (ms: number) => number
export type RestoreClock = () => void
