import { z } from 'zod'

const CHECKOUT_RETURNS = ['start', 'success', 'cancelled', 'expired'] as const

export const subscriptionSearchSchema = z.object({
  checkout: z.enum(CHECKOUT_RETURNS).optional().catch(undefined),
})

export type SubscriptionSearch = z.infer<typeof subscriptionSearchSchema>
