import {
  BillingAccessPendingStatus,
  BillingPlanCode,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

export const subscriptionSummaryResponseSchema = z.object({
  status: z.union([z.enum(SubscriptionStatus), z.literal(BillingAccessPendingStatus)]),
  planCode: z.enum(BillingPlanCode),
  planName: z.string().min(1),
  monthlyPrice: z.number().positive(),
  trialStartedAt: z.iso.datetime().optional(),
  trialEndsAt: z.iso.datetime().optional(),
  trialUsedByEmail: z.boolean(),
})
