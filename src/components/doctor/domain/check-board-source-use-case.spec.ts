import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { Board } from '../../board'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import * as RegistryService from '../../board/domain/registry-service'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { checkBoardSource } from './check-board-source-use-case'
import { CheckState } from './doctor.types'

describe('check-board-source-use-case', () => {
  let projectDir: FilePath

  const driveProjectWith = async (board: Board) => {
    const config = createTestConfig({ board: { adapter: board.name } })

    await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, YAML.stringify(config))
    // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
    spyOn(RegistryService, 'findBoardByName').mockReturnValueOnce(board)
  }

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('checkBoardSource', () => {
    it('skips while the config does not load', async () => {
      const checkResult = await checkBoardSource({ projectDir })
      expect(checkResult.state).toBe(CheckState.Skipped)
    })

    it('is ok when the board is found in the project', async () => {
      await driveProjectWith(createTestBoard())

      const checkResult = await checkBoardSource({ projectDir })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('fails when the board is missing from the project', async () => {
      const source = { hint: 'Run "backlog init" first.', state: BoardSourceState.Missing }
      await driveProjectWith(createTestBoard({ source }))

      const checkResult = await checkBoardSource({ projectDir })

      expect(checkResult.state).toBe(CheckState.Failed)
    })
  })
})
