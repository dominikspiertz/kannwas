import { formatTaggedText, Separator } from '../../../shared/utils'
import type { SystemPromptFiles } from './system-prompt.types'

/**
 * The system prompt every agent runs under: the shipped rules, then the project's rules in a tag.
 */
export const createSystemPrompt = ({ projectRules, shippedRules }: SystemPromptFiles) =>
  [shippedRules.trim(), formatTaggedText('project-rules', projectRules)]
    .filter(Boolean)
    .join(Separator.BlankLine)
