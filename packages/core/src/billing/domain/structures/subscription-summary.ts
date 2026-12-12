import type { BillingAccessStatus } from '#billing/domain/structures/billing-access-status.ts'
import type { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import type { BillingPlanCode } from '#billing/domain/structures/billing-plan.ts'
import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'
import type { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'

export type SubscriptionSummary = {
  readonly status: BillingAccessStatus
  readonly planCode: BillingPlanCode
  readonly planName: string
  readonly monthlyPrice: number
  readonly trialStartedAt?: Date
  readonly trialEndsAt?: Date
  readonly trialUsedByEmail: boolean
  readonly currentPeriodStartedAt?: Date
  readonly currentPeriodEndsAt?: Date
  readonly paymentMethod?: PaymentMethodSnapshot
  readonly latestCheckout?: {
    readonly status: BillingCheckoutStatus
    readonly paymentMethod: PaymentMethodType
    readonly expiresAt: Date
    readonly url?: string
  }
  readonly canCancel: boolean
  readonly cancellation?: {
    readonly requestedAt: Date
    readonly requestedByName: string
    readonly accessEndsAt: Date
  }
}
