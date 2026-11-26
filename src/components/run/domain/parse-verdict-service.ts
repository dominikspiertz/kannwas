import { z } from 'zod'
import type { ParseVerdictResult } from './parse-verdict-service.types'
import { VerdictState } from './verdict.types'
import { verdictTextSchema } from './verdict-schema'

const verdictKey = '"verdict"'
const verdictLanguages: ReadonlySet<string | null | undefined> = new Set([undefined, null, 'json'])

// Bun's CommonMark parser walks the message; only the text of its code blocks is kept.
const listVerdictTexts = (message: string) => {
  const verdictTexts: string[] = []

  Bun.markdown.render(message, {
    code: (text, meta) => {
      if (verdictLanguages.has(meta?.language?.toLowerCase()) && text.includes(verdictKey)) {
        verdictTexts.push(text)
      }

      return ''
    },
  })

  return verdictTexts
}

// The last JSON block that names a verdict wins, so a code sample before or after it does not stand
// in for it. A message without such a block may be the object alone.
const extractVerdictText = (message: string) => {
  const [verdictText] = listVerdictTexts(message).reverse()
  const trimmedMessage = message.trim()

  return verdictText ?? (trimmedMessage.startsWith('{') ? trimmedMessage : undefined)
}

/**
 * Reads the verdict an agent ends its last message with. No block is a result of its own, apart
 * from a block that does not hold up: a run without a verdict is inconclusive, not a pass.
 */
export const parseVerdict = (message: string): ParseVerdictResult => {
  const verdictText = extractVerdictText(message)

  if (verdictText === undefined) {
    return { state: VerdictState.Missing }
  }

  const {
    data: verdict,
    error: verdictError,
    success: isVerdictValid,
  } = verdictTextSchema.safeParse(verdictText)

  if (!isVerdictValid) {
    const issues = verdictError.issues.map(
      ({ message: issueMessage, path }) => `${z.core.toDotPath(path) || 'block'}: ${issueMessage}`
    )

    return { message: issues.join('; '), state: VerdictState.Invalid }
  }

  return { state: VerdictState.Found, verdict }
}
