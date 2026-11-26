import type { ResolvedConfig } from '../../definition'

export interface CreateVerdictPromptInput {
  stageId: ResolvedConfig['stages'][number]['id']
  stages: ResolvedConfig['stages']
}
