import { describe, expect, it } from 'bun:test'
import { DoctorArea } from '../../domain/doctor.types'
import { doctorCommandSchema } from './doctor-command-schema'

describe('doctor-command-schema', () => {
  describe('doctorCommandSchema', () => {
    it('accepts an area doctor has', () => {
      const { data: doctorCommandValues } = doctorCommandSchema.safeParse({
        area: DoctorArea.Board,
      })

      expect(doctorCommandValues).toEqual({ area: DoctorArea.Board, json: false })
    })

    it('accepts no area', () => {
      const { data: doctorCommandValues } = doctorCommandSchema.safeParse({})
      expect(doctorCommandValues).toEqual({ json: false })
    })

    it('takes the JSON flag as given', () => {
      const { data: doctorCommandValues } = doctorCommandSchema.safeParse({ json: true })
      expect(doctorCommandValues).toEqual({ json: true })
    })

    it('names the areas doctor has when the area is none of them', () => {
      const { error } = doctorCommandSchema.safeParse({ area: 'nonsense' })

      expect(error?.issues[0]?.message).toBe(
        'Doctor has no area "nonsense". The areas are: agents, board, project.'
      )
    })
  })
})
