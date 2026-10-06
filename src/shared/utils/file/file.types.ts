import type { rename } from 'node:fs/promises'

export type FilePath = Extract<Parameters<typeof rename>[1], string>

export type FileContent = Awaited<ReturnType<Bun.BunFile['text']>>
