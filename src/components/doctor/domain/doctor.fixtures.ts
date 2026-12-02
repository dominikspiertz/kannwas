import { faker } from '@faker-js/faker'
import type { CheckedResult } from './doctor.types'
import { CheckState, DoctorArea } from './doctor.types'

export const createTestCheckedResult = (overrides: Partial<CheckedResult> = {}): CheckedResult => {
  const defaults: CheckedResult = {
    area: faker.helpers.enumValue(DoctorArea),
    id: faker.word.noun(),
    state: faker.helpers.enumValue(CheckState),
    summary: faker.lorem.sentence(),
  }

  return { ...defaults, ...overrides }
}
