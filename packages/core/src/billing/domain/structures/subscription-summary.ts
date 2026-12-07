import type { BillingAccessStatus } from '#billing/domain/structures/billing-access-status.ts'
import type { BillingPlanCode } from '#billing/domain/structures/billing-plan.ts'

export type SubscriptionSummary = {
  readonly status: BillingAccessStatus
  readonly planCode: BillingPlanCode
  readonly planName: string
  readonly monthlyPrice: number
  readonly trialStartedAt?: Date
  readonly trialEndsAt?: Date
  readonly trialUsedByEmail: boolean
}
