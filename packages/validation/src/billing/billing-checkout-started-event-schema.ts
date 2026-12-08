import { z } from 'zod'

export const billingCheckoutStartedEventSchema = z.strictObject({
  checkoutId: z.uuid(),
  establishmentId: z.uuid(),
  expiresAt: z.iso.datetime(),
})
