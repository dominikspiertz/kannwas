import type { ResolvedConfig } from './config-schema.types'

export interface HashDefinitionInput {
  agentFiles: Record<string, string>
  config: ResolvedConfig
  projectPrompt: string
  systemPrompt: string
}
