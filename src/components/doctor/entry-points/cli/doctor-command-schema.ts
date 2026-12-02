import { z } from 'zod'
import { DoctorArea } from '../../domain/doctor.types'

export const doctorCommandSchema = z.object({
  area: z
    .enum(DoctorArea, {
      error: ({ input }) =>
        `Doctor has no area "${input}". The areas are: ${Object.values(DoctorArea).join(', ')}.`,
    })
    .optional(),
  json: z.boolean().default(false),
})
