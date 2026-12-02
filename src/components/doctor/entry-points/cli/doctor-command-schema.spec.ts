import { describe, expect, it } from 'bun:test'
import { DoctorArea } from '../../domain/doctor.types'
import { doctorCommandSchema } from './doctor-command-schema'

describe('doctor-command-schema', () => {
  describe('doctorCommandSchema', () => {
    it('accepts an area doctor has', () => {
      const { data } = doctorCommandSchema.safeParse({ area: DoctorArea.Board })

      expect(data).toEqual({ area: DoctorArea.Board, json: false })
    })

    it('accepts no area', () => {
      const { data } = doctorCommandSchema.safeParse({})

      expect(data).toEqual({ json: false })
    })

    it('takes the JSON flag as given', () => {
      const { data } = doctorCommandSchema.safeParse({ json: true })

      expect(data).toEqual({ json: true })
    })

    it('names the areas doctor has when the area is none of them', () => {
      const { error } = doctorCommandSchema.safeParse({ area: 'nonsense' })

      expect(error?.issues[0]?.message).toBe(
        'Doctor has no area "nonsense". The areas are: agents, board, project.'
      )
    })
  })
})
