import { BillingProviderEventType } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

export const billingProviderEventReceivedEventSchema = z.strictObject({
  establishmentId: z.uuid(),
  providerEventId: z.string().min(1),
  type: z.enum(BillingProviderEventType),
  checkoutId: z.uuid().optional(),
  providerSubscriptionId: z.string().min(1).optional(),
})
