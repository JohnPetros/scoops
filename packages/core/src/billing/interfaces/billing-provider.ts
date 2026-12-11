import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { BillingCheckoutRequest } from '#billing/domain/structures/billing-checkout-request.ts'
import type { BillingPaymentMethodChange } from '#billing/domain/structures/billing-payment-method-change.ts'
import type { BillingProviderCustomer } from '#billing/domain/structures/billing-provider-customer.ts'
import type { BillingProviderEvent } from '#billing/domain/structures/billing-provider-event.ts'
import type { BillingProviderPayment } from '#billing/domain/structures/billing-provider-payment.ts'
import type { CheckoutSession } from '#billing/domain/structures/checkout-session.ts'
import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'
import type { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'

export interface BillingProvider {
  saveCustomer(
    customer: BillingProviderCustomer,
    providerCustomerId?: string,
  ): Promise<string>
  createCheckout(request: BillingCheckoutRequest): Promise<CheckoutSession>
  cancelCheckout(checkout: BillingCheckout): Promise<void>
  findCheckoutPayment(checkout: BillingCheckout): Promise<BillingProviderPayment>
  findPaymentMethod(
    providerSubscriptionId: string,
  ): Promise<PaymentMethodSnapshot | undefined>
  parseEvent(payload: unknown): BillingProviderEvent | undefined
  changePaymentMethod(request: BillingPaymentMethodChange): Promise<CheckoutSession>
  cancelSubscription(request: {
    providerSubscriptionId: string
    lastAccessDate: Date
  }): Promise<{ removedPaymentIds: string[] }>
  resumeSubscription(request: {
    providerSubscriptionId: string
    removedPaymentIds: readonly string[]
  }): Promise<void>
  refundCharge(providerChargeId: string): Promise<void>
  createPaymentLink(
    establishmentId: string,
    subscriptionId: string,
    paymentMethodType: PaymentMethodType,
  ): Promise<CheckoutSession>
}
