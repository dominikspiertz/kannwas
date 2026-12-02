import type { z } from 'zod'
import type { doctorCommandSchema } from './doctor-command-schema'

export type DoctorCommandValues = z.output<typeof doctorCommandSchema>
