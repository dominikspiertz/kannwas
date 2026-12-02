import { checkAgentFiles } from './check-agent-files-use-case'
import { checkBoardSource } from './check-board-source-use-case'
import { checkBoardTool } from './check-board-tool-use-case'
import { checkHarnesses } from './check-harnesses-use-case'
import { checkProject } from './check-project-use-case'
import { checkStore } from './check-store-use-case'
import type { Check } from './doctor.types'
import { DoctorArea } from './doctor.types'

/**
 * Every check doctor runs, in the order it reports them. A new check is one entry.
 */
export const checks: Check[] = [
  { area: DoctorArea.Project, id: 'project', run: checkProject },
  { area: DoctorArea.Project, id: 'store', run: checkStore },
  { area: DoctorArea.Agents, id: 'agent-files', run: checkAgentFiles },
  { area: DoctorArea.Agents, id: 'harnesses', run: checkHarnesses },
  { area: DoctorArea.Board, id: 'board-tool', run: checkBoardTool },
  { area: DoctorArea.Board, id: 'board-source', run: checkBoardSource },
]
