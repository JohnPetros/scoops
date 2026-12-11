import { SubscriptionCancellationReason } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

export const cancelSubscriptionSchema = z
  .object({
    reason: z.enum(SubscriptionCancellationReason).optional(),
  })
  .optional()
  .transform((body) => body ?? {})
