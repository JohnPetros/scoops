import type { BillingProviderEventType } from '#billing/domain/structures/billing-provider-event-type.ts'

export type BillingProviderEvent = {
  readonly providerEventId: string
  readonly type: BillingProviderEventType
  readonly providerEventType: string
  readonly occurredAt: Date
  readonly checkoutReference?: string
  readonly providerCheckoutId?: string
  readonly providerPaymentId?: string
  readonly providerSubscriptionId?: string
  readonly providerCustomerId?: string
}
