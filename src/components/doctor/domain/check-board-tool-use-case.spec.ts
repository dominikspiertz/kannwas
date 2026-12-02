import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { Board } from '../../board'
import { createTestBoard, createTestTool } from '../../board/domain/board.fixtures'
import * as RegistryService from '../../board/domain/registry-service'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { checkBoardTool } from './check-board-tool-use-case'
import { CheckState } from './doctor.types'

describe('check-board-tool-use-case', () => {
  let projectDir: FilePath

  const driveProjectWith = async (board: Board | undefined) => {
    const config = createTestConfig({ board: { adapter: board?.name ?? 'unknown' } })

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

  describe('checkBoardTool', () => {
    it('skips while the config does not load', async () => {
      const checkResult = await checkBoardTool({ projectDir })
      expect(checkResult.state).toBe(CheckState.Skipped)
    })

    it('fails when the config names a board Kannwas cannot drive', async () => {
      await driveProjectWith(undefined)

      const checkResult = await checkBoardTool({ projectDir })

      expect(checkResult.state).toBe(CheckState.Failed)
    })

    it('skips a board that is not driven through an executable', async () => {
      await driveProjectWith(createTestBoard())

      const checkResult = await checkBoardTool({ projectDir })

      expect(checkResult.state).toBe(CheckState.Skipped)
    })

    it('is ok when the executable of the board meets the minimum version', async () => {
      const tool = createTestTool({ executable: process.execPath, minimumVersion: '0.0.1' })
      await driveProjectWith(createTestBoard({ tool }))

      const checkResult = await checkBoardTool({ projectDir })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('fails when the executable of the board is not installed', async () => {
      const tool = createTestTool({ executable: 'kannwas-no-such-tool' })
      await driveProjectWith(createTestBoard({ tool }))

      const checkResult = await checkBoardTool({ projectDir })

      expect(checkResult.state).toBe(CheckState.Failed)
    })
  })
})
