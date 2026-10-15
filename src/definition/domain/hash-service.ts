import { CryptoHasher } from 'bun'
import canonicalize from 'canonicalize'
import type { HashDefinitionInput } from './hash-service.types'

export const hashDefinition = (input: HashDefinitionInput) => {
  const canonicalDefinition = canonicalize(input)

  if (!canonicalDefinition) {
    throw new Error('A definition must canonicalize to a string.')
  }

  return new CryptoHasher('sha256').update(canonicalDefinition).digest('hex')
}
