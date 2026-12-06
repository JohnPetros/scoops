import { EstablishmentStatus } from '@scoops/core/identity/domain/structures'
import { z } from 'zod'

import { emailSchema } from '../identity/email-schema.ts'

export const establishmentActivatedEventSchema = z
  .object({
    establishmentId: z.uuid(),
    status: z.enum(EstablishmentStatus),
    activatedAt: z.iso.datetime(),
    firstManagerEmail: emailSchema,
  })
  .strict()
