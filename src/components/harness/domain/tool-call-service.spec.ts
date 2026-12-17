import { describe, expect, it } from 'bun:test'
import { createToolDeniedEvent, readToolName } from './tool-call-service'

describe('tool-call-service', () => {
  describe('readToolName', () => {
    it('reads the tool name that Claude Code puts beside a tool call', () => {
      const toolName = readToolName({ _meta: { claudeCode: { toolName: 'Bash' } } })
      expect(toolName).toBe('Bash')
    })

    it('reads the tool name that opencode puts in the name of a tool call', () => {
      const toolName = readToolName({ name: 'write' })
      expect(toolName).toBe('write')
    })

    it.each([
      ['a tool call without extension data', {}],
      ['extension data of another harness', { _meta: { other: { toolName: 'Bash' } } }],
      ['a tool name that is not text', { _meta: { claudeCode: { toolName: 7 } } }],
      ['a tool call whose name is null', { name: null }],
      ['a tool call whose name is empty', { name: '' }],
    ])('names no tool for %s', (_description, toolCall) => {
      const toolName = readToolName(toolCall)
      expect(toolName).toBeUndefined()
    })
  })

  describe('createToolDeniedEvent', () => {
    it('leaves out a title the harness gives as null', () => {
      const event = createToolDeniedEvent({ title: null, toolCallId: 'c' }, 'Bash')
      expect(event).not.toHaveProperty('title')
    })
  })
})
