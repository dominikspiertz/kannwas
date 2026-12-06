import { describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { HarnessId } from '../../harness'
import { ConfigState } from './config.types'
import { chooseConfigFile, renderConfigFile } from './config-file-service'
import { configSchema } from './config-schema'
import { createStages } from './stage-service'

describe('config-file-service', () => {
  describe('renderConfigFile', () => {
    const board = { adapter: 'backlog-md', options: { dir: 'backlog' } }
    const harnesses = [{ id: HarnessId.ClaudeCode }, { id: HarnessId.Opencode }]

    it('renders modeline, version first, block style and blank lines between sections', () => {
      const stages = createStages(['To Do', 'Done'])

      const text = renderConfigFile({ board, harnesses, stages })

      expect(text).toMatchInlineSnapshot(`
        "# yaml-language-server: $schema=./schema/kannwas.schema.json

        version: 1

        board:
          adapter: backlog-md
          options:
            dir: backlog

        harnesses:
          - id: claude-code
          - id: opencode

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
      const text = renderConfigFile({ board, harnesses, stages: createStages(['To Do', 'Done']) })
      const parsedConfig = configSchema.safeParse(YAML.parse(text))

      expect(parsedConfig.success).toBe(true)
    })

    it.each([
      ['a YAML boolean word', 'no'],
      ['a colon', 'Review: QA'],
      ['a hash', '# Review'],
      ['a number', '1.0'],
    ])('keeps a label with %s a string', (_description, label) => {
      const text = renderConfigFile({ board, harnesses, stages: [{ id: 'review', label }] })
      const parsedConfig = YAML.parse(text)

      expect(parsedConfig).toMatchObject({ stages: [{ label }] })
    })
  })

  describe('chooseConfigFile', () => {
    const yamlConfigFile = { path: '/project/.kannwas/config.yaml', text: 'version: 1' }
    const ymlConfigFile = { path: '/project/.kannwas/config.yml', text: 'version: 1' }
    const unreadableConfigFile = { message: 'EACCES', path: yamlConfigFile.path }

    it('chooses the one file there is', () => {
      const chosenConfigFile = chooseConfigFile([yamlConfigFile])
      expect(chosenConfigFile).toEqual(yamlConfigFile)
    })

    it('reports that there is no file', () => {
      const chosenConfigFile = chooseConfigFile([])
      expect(chosenConfigFile).toEqual({ state: ConfigState.Missing })
    })

    it('reports both paths when the project has two files', () => {
      const chosenConfigFile = chooseConfigFile([yamlConfigFile, ymlConfigFile])

      expect(chosenConfigFile).toEqual({
        paths: [yamlConfigFile.path, ymlConfigFile.path],
        state: ConfigState.Ambiguous,
      })
    })

    it('reports a file that cannot be read with the reason', () => {
      const chosenConfigFile = chooseConfigFile([unreadableConfigFile])

      expect(chosenConfigFile).toEqual({
        message: 'EACCES',
        path: yamlConfigFile.path,
        state: ConfigState.Unreadable,
      })
    })
  })
})
