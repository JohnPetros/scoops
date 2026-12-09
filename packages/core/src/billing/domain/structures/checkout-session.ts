export type CheckoutSession = {
  readonly url: string
  readonly providerCheckoutId?: string
  readonly providerSubscriptionId?: string
  readonly providerPaymentId?: string
}
