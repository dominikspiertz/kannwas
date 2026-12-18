import { inspectProject } from '../../definition'
import { describeProject } from './describe-project-service'
import type { CheckInput } from './doctor.types'

export const checkProject = async ({ projectDir }: CheckInput) => {
  const inspectionResult = await inspectProject(projectDir, { readOnly: true })

  const { summary, ...checkResult } = describeProject(inspectionResult)

  return { ...checkResult, summary: `${projectDir}: ${summary}` }
}
