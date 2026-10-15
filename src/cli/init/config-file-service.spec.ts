import { describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { configSchema } from '../../definition'
import { renderConfigFile } from './config-file-service'
import { createStages } from './stage-service'

describe('config-file-service', () => {
  describe('renderConfigFile', () => {
    const board = { adapter: 'backlog-md', options: { dir: 'backlog' } }

    it('renders modeline, version first, block style and blank lines between sections', () => {
      const stages = createStages(['To Do', 'Done'])

      const text = renderConfigFile({ board, stages })

      expect(text).toMatchInlineSnapshot(`
        "# yaml-language-server: $schema=./schema/kannwas.schema.json

        version: 1

        board:
          adapter: backlog-md
          options:
            dir: backlog

        stages:
          - id: to-do
            label: To Do
          - id: done
            label: Done
            terminal: true
        "
      `)
    })

    it('renders a file the config schema accepts', () => {
      const text = renderConfigFile({ board, stages: createStages(['To Do', 'Done']) })
      expect(configSchema.safeParse(YAML.parse(text)).success).toBe(true)
    })

    it.each([
      ['a YAML boolean word', 'no'],
      ['a colon', 'Review: QA'],
      ['a hash', '# Review'],
      ['a number', '1.0'],
    ])('keeps a label with %s a string', (_description, label) => {
      const text = renderConfigFile({ board, stages: [{ id: 'review', label }] })
      expect(YAML.parse(text)).toMatchObject({ stages: [{ label }] })
    })
  })
})
