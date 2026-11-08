export const NoticeLevel = {
  Error: 'error',
  Info: 'info',
  Warn: 'warn',
} as const

export type NoticeLevel = (typeof NoticeLevel)[keyof typeof NoticeLevel]

export interface Notice {
  level: NoticeLevel
  message: string
}
