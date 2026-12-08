import { describe, expect, it } from 'bun:test'
import { CommandVerb, RunOutcome, RunStopReason } from '../../../db'
import type { AdoptConfigResult } from '../../definition'
import { AdoptionState, ConfigState } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { configSchema } from '../../definition/domain/config-schema'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestCommand } from '../data-access/command.fixtures'
import type { RunTickResult } from './run-tick-use-case.types'
import {
  createReadyNotices,
  createRunClosedNotice,
  createRunErrorNotice,
  createTickErrorNotices,
  createTickNotices,
  describeRefusal,
} from './tick-notice-service'
import { NoticeLevel } from './tick-notice-service.types'

const hashLength = 64
const config = configSchema.parse(createTestConfig())

const createTickResult = (overrides: Partial<RunTickResult> = {}): RunTickResult => ({
  adoption: { config, definition: createTestDefinition(), state: AdoptionState.Unchanged },
  dispatch: { stalledTickets: [], startedTickets: [] },
  executeCommandsResult: [],
  reconciliation: {
    adoptedTickets: [],
    movedTickets: [],
    refreshedTickets: [],
    unmappedBoardTickets: [],
  },
  strandedRuns: [],
  ...overrides,
})

describe('tick-notice-service', () => {
  describe('createTickNotices', () => {
    it('says nothing about a quiet tick', () => {
      const notices = createTickNotices(createTickResult())
      expect(notices).toEqual([])
    })

    it('says a run was cleared for a ticket', () => {
      const ticket = createTestTicket({ externalId: 'TASK-1' })
      const command = createTestCommand({ verb: CommandVerb.Run })

      const notices = createTickNotices(
        createTickResult({ executeCommandsResult: [{ command, error: undefined, ticket }] })
      )

      expect(notices).toEqual([{ level: NoticeLevel.Info, message: 'Cleared TASK-1 to run.' }])
    })

    it('says a run is cancelled', () => {
      const ticket = createTestTicket({ externalId: 'TASK-1' })
      const command = createTestCommand({ verb: CommandVerb.Cancel })

      const notices = createTickNotices(
        createTickResult({ executeCommandsResult: [{ command, error: undefined, ticket }] })
      )

      expect(notices).toEqual([
        {
          level: NoticeLevel.Info,
          message: 'Cancelling the run on TASK-1. It waits for a person.',
        },
      ])
    })

    it('warns when a command could not be done', () => {
      const ticket = createTestTicket({ externalId: 'TASK-1' })
      const command = createTestCommand({ verb: CommandVerb.Cancel })

      const notices = createTickNotices(
        createTickResult({
          executeCommandsResult: [{ command, error: 'No run works on it.', ticket }],
        })
      )

      expect(notices).toEqual([
        { level: NoticeLevel.Warn, message: 'Could not cancel TASK-1: No run works on it.' },
      ])
    })

    it('warns without a ticket when the command names none', () => {
      const command = createTestCommand({ ticketId: null, verb: CommandVerb.Poke })

      const notices = createTickNotices(
        createTickResult({
          executeCommandsResult: [{ command, error: 'It names no ticket.', ticket: undefined }],
        })
      )

      expect(notices).toEqual([
        { level: NoticeLevel.Warn, message: 'Could not poke: It names no ticket.' },
      ])
    })

    it('says a new definition was adopted, every time it is', () => {
      const definition = createTestDefinition({ hash: '1'.repeat(hashLength) })

      const notices = createTickNotices(
        createTickResult({ adoption: { config, definition, state: AdoptionState.Adopted } })
      )

      expect(notices).toEqual([
        { level: NoticeLevel.Info, message: 'Adopted a new definition (11111111).' },
      ])
    })

    it('says a refused config once', () => {
      const adoption: AdoptConfigResult = {
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Empty },
      }

      const notices = createTickNotices(createTickResult({ adoption }))

      expect(notices).toEqual([
        {
          level: NoticeLevel.Warn,
          message:
            'Kept the current definition. The config file is empty. Add your board and stages, or run "kannwas init" in a new project.',
        },
      ])
    })

    it('does not repeat a refusal it already told', () => {
      const adoption: AdoptConfigResult = {
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Empty },
      }

      const notices = createTickNotices(
        createTickResult({ adoption }),
        'The config file is empty. Add your board and stages, or run "kannwas init" in a new project.'
      )

      expect(notices).toEqual([])
    })

    it('says an agent file that was refused, with the reason the definition gives', () => {
      const adoption: AdoptConfigResult = {
        problems: [{ agent: 'implementer', problem: 'missing' }],
        state: AdoptionState.AgentsRefused,
      }

      const notices = createTickNotices(createTickResult({ adoption }))

      expect(notices).toEqual([
        {
          level: NoticeLevel.Warn,
          message:
            'Kept the current definition. The agent files cannot be used: agent implementer has no file with that id.',
        },
      ])
    })

    it('says a refusal of the same kind again when its reason differs from the one told', () => {
      const adoption: AdoptConfigResult = {
        problems: [{ agent: 'implementer', problem: 'missing' }],
        state: AdoptionState.AgentsRefused,
      }

      const notices = createTickNotices(
        createTickResult({ adoption }),
        'The agent files cannot be used: agent reviewer has no file with that id.'
      )

      expect(notices).toEqual([
        {
          level: NoticeLevel.Warn,
          message:
            'Kept the current definition. The agent files cannot be used: agent implementer has no file with that id.',
        },
      ])
    })

    it('says that the definition is current again without telling it', () => {
      const notices = createTickNotices(createTickResult(), 'The config file is empty.')
      expect(notices).toEqual([])
    })

    it('says which run was closed as stranded', () => {
      const strandedRun = createTestRun({ id: 'run-1' })

      const notices = createTickNotices(createTickResult({ strandedRuns: [strandedRun] }))

      expect(notices).toEqual([
        {
          level: NoticeLevel.Warn,
          message: 'Run run-1 had no lease any more. It is closed as stranded.',
        },
      ])
    })

    it('says on which ticket an agent started', () => {
      const ticket = createTestTicket({ externalId: 'TASK-1' })

      const notices = createTickNotices(
        createTickResult({ dispatch: { stalledTickets: [], startedTickets: [ticket] } })
      )

      expect(notices).toEqual([
        { level: NoticeLevel.Info, message: 'Started the agent on TASK-1.' },
      ])
    })

    it('says which ticket is stalled', () => {
      const ticket = createTestTicket({ externalId: 'TASK-2', failureCount: 3 })

      const notices = createTickNotices(
        createTickResult({ dispatch: { stalledTickets: [ticket], startedTickets: [] } })
      )

      expect(notices).toEqual([
        {
          level: NoticeLevel.Warn,
          message:
            'TASK-2 is stalled: it failed 3 runs in a row. Nothing runs on it until a person clears it.',
        },
      ])
    })
  })

  describe('describeRefusal', () => {
    it('gives no reason for a definition that was not refused', () => {
      const refusalReason = describeRefusal(createTickResult().adoption)
      expect(refusalReason).toBeUndefined()
    })

    it('gives the reason of a refusal', () => {
      const refusalReason = describeRefusal({
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Empty },
      })

      expect(refusalReason).toBe(
        'The config file is empty. Add your board and stages, or run "kannwas init" in a new project.'
      )
    })
  })

  describe('createReadyNotices', () => {
    it('says it watches the project', () => {
      const notices = createReadyNotices('/project', [])

      expect(notices).toEqual([
        {
          level: NoticeLevel.Info,
          message: 'Watching the board of /project. Press Ctrl-C to stop.',
        },
      ])
    })

    it('warns about each run an earlier daemon left open', () => {
      const notices = createReadyNotices('/project', [createTestRun({ id: 'run-1' })])

      expect(notices[1]).toEqual({
        level: NoticeLevel.Warn,
        message: 'Run run-1 was left open by an earlier daemon. It is closed as stranded.',
      })
    })
  })

  describe('createRunClosedNotice', () => {
    it('says how the run ended', () => {
      const notice = createRunClosedNotice(
        createTestRun({
          id: 'run-1',
          outcome: RunOutcome.Halted,
          stopReason: RunStopReason.EndTurn,
        })
      )

      expect(notice).toEqual({
        level: NoticeLevel.Info,
        message: 'Run run-1 ended: halted, end_turn.',
      })
    })
  })

  describe('createRunErrorNotice', () => {
    it('names the ticket and the failure as an error', () => {
      const notice = createRunErrorNotice(new Error('The harness crashed.'), {
        externalId: 'TASK-1',
      })

      expect(notice).toEqual({
        level: NoticeLevel.Error,
        message: 'The run on TASK-1 failed: The harness crashed.',
      })
    })
  })

  describe('createTickErrorNotices', () => {
    it.each([
      ['a message without a full stop', 'backlog failed', 'backlog failed'],
      ['a message that ends with a full stop', 'backlog is gone.', 'backlog is gone'],
    ])('says the daemon goes on after %s', (_description, errorMessage, toldMessage) => {
      const notices = createTickErrorNotices(new Error(errorMessage))

      expect(notices).toEqual([
        {
          level: NoticeLevel.Error,
          message: `A tick failed: ${toldMessage}. The daemon keeps running and ticks again.`,
        },
      ])
    })

    it('does not repeat a failure it already told', () => {
      const notices = createTickErrorNotices(new Error('backlog failed'), 'backlog failed')
      expect(notices).toEqual([])
    })

    it('says a failure that differs from the one of the tick before', () => {
      const notices = createTickErrorNotices(new Error('agents unreadable'), 'backlog failed')

      expect(notices).toEqual([
        {
          level: NoticeLevel.Error,
          message: 'A tick failed: agents unreadable. The daemon keeps running and ticks again.',
        },
      ])
    })
  })
})
