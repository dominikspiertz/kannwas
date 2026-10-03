import { afterEach, beforeEach, mock } from 'bun:test'
import { faker } from '@faker-js/faker'

const fakerSeed = 1234

beforeEach(() => {
  faker.seed(fakerSeed)
})

afterEach(() => {
  mock.restore()
  mock.clearAllMocks()
})
