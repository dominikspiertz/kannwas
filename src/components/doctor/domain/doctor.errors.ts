import { AppError } from '../../../shared/errors'
import { DoctorArea } from './doctor.types'

export class DoctorError extends AppError {
  static describeUnknownArea(area: string) {
    return `Doctor has no area "${area}". The areas are: ${Object.values(DoctorArea).join(', ')}.`
  }

  constructor(area: string) {
    super('doctor-unknown-area', DoctorError.describeUnknownArea(area))
  }
}
