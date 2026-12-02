import { checkProject } from './check-project-use-case'
import type { Check } from './doctor.types'
import { DoctorArea } from './doctor.types'

/**
 * Every check doctor runs, in the order it reports them. A new check is one entry.
 */
export const checks: Check[] = [{ area: DoctorArea.Project, id: 'project', run: checkProject }]
