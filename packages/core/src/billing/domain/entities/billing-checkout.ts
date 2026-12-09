import type { Entity } from '#shared/domain/entities/entity.ts'
import type { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import type { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import type { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'

export type BillingCheckout = Entity & {
  establishmentId: string
  paymentMethod: PaymentMethodType
  status: BillingCheckoutStatus
  previousSubscriptionStatus:
    | typeof SubscriptionStatus.Trial
    | typeof SubscriptionStatus.Blocked
  providerCheckoutId?: string
  providerSubscriptionId?: string
  providerPaymentId?: string
  url?: string
  expiresAt: Date
  settledAt?: Date
  createdAt: Date
  updatedAt: Date
}

export type BillingCheckoutCreate = Omit<
  BillingCheckout,
  'id' | 'createdAt' | 'updatedAt'
>

export type BillingCheckoutUpdate = Partial<
  Pick<
    BillingCheckout,
    | 'status'
    | 'providerCheckoutId'
    | 'providerSubscriptionId'
    | 'providerPaymentId'
    | 'url'
    | 'settledAt'
  >
>
