import { z } from 'zod'
import { DoctorArea } from '../../domain/doctor.types'

export const doctorArgsSchema = z.object({
  area: z.enum(DoctorArea).optional(),
})

export const doctorOptionsSchema = z.object({
  json: z.boolean().default(false),
})
