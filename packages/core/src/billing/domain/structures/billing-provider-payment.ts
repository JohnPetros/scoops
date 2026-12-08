import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'

export type BillingProviderPayment = {
  readonly status: 'confirmed' | 'under-risk-analysis' | 'declined' | 'pending'
  readonly providerPaymentId?: string
  readonly providerSubscriptionId?: string
  readonly confirmedAt?: Date
  readonly nextDueDate?: Date
  readonly paymentMethod?: PaymentMethodSnapshot
}
