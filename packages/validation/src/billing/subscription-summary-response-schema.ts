import {
  BillingAccessPendingStatus,
  BillingCheckoutStatus,
  BillingPlanCode,
  PaymentMethodStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

import { httpUrlSchema } from './http-url-schema.ts'

const paymentMethodResponseSchema = z.object({
  type: z.enum(PaymentMethodType),
  status: z.enum(PaymentMethodStatus),
  brand: z.string().optional(),
  lastFourDigits: z.string().min(1).optional(),
  expirationMonth: z.number().int().min(1).max(12).optional(),
  expirationYear: z.number().int().positive().optional(),
})

const latestCheckoutResponseSchema = z.object({
  status: z.enum(BillingCheckoutStatus),
  paymentMethod: z.enum(PaymentMethodType),
  expiresAt: z.iso.datetime(),
  url: httpUrlSchema.optional(),
})

const cancellationResponseSchema = z.object({
  requestedAt: z.iso.datetime(),
  requestedByName: z.string().min(1),
  accessEndsAt: z.iso.datetime(),
})

export const subscriptionSummaryResponseSchema = z.object({
  status: z.union([z.enum(SubscriptionStatus), z.literal(BillingAccessPendingStatus)]),
  planCode: z.enum(BillingPlanCode),
  planName: z.string().min(1),
  monthlyPrice: z.number().positive(),
  trialStartedAt: z.iso.datetime().optional(),
  trialEndsAt: z.iso.datetime().optional(),
  trialUsedByEmail: z.boolean(),
  currentPeriodStartedAt: z.iso.datetime().optional(),
  currentPeriodEndsAt: z.iso.datetime().optional(),
  paymentMethod: paymentMethodResponseSchema.optional(),
  latestCheckout: latestCheckoutResponseSchema.optional(),
  canCancel: z.boolean(),
  cancellation: cancellationResponseSchema.optional(),
})
