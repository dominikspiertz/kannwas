import { inspectProject } from '../../definition'
import { describeProject } from './describe-project-service'
import type { CheckInput } from './doctor.types'

export const checkProject = async ({ projectDir }: CheckInput) => {
  const inspectionResult = await inspectProject(projectDir, { readOnly: true })

  return describeProject(inspectionResult)
}
