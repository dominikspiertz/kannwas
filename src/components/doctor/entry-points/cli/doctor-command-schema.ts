import { z } from 'zod'
import { Separator } from '../../../../shared/utils'
import { DoctorArea } from '../../domain/doctor.types'

export const doctorCommandSchema = z.object({
  area: z
    .enum(DoctorArea, {
      error: ({ input }) =>
        `Doctor has no area "${input}". The areas are: ${Object.values(DoctorArea).join(Separator.Comma)}.`,
    })
    .optional(),
  json: z.boolean().default(false),
})
