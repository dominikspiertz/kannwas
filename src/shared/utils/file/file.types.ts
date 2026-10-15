import type { rename } from 'node:fs/promises'
import type { BunFile } from 'bun'

export type FilePath = Extract<Parameters<typeof rename>[1], string>

export type FileContent = Awaited<ReturnType<BunFile['text']>>
