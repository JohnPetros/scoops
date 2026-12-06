import { EstablishmentStatus } from '@scoops/core/identity/domain/structures'
import { z } from 'zod'

export const establishmentActivatedEventSchema = z
  .object({
    establishmentId: z.uuid(),
    status: z.enum(EstablishmentStatus),
    activatedAt: z.iso.datetime(),
    firstManagerEmail: z.email().max(254),
  })
  .strict()
