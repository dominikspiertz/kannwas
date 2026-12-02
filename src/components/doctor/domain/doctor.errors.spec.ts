import { describe, expect, it } from 'bun:test'
import { DoctorError } from './doctor.errors'

describe('doctor.errors', () => {
  describe('DoctorError', () => {
    it('names the area a person typed and lists the areas there are', () => {
      const { message } = new DoctorError('nonsense')
      expect(message).toBe('Doctor has no area "nonsense". The areas are: agents, board, project.')
    })
  })
})
