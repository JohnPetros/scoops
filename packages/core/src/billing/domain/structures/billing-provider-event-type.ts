export const BillingProviderEventType = {
  CheckoutPaid: 'checkout-paid',
  CheckoutCancelled: 'checkout-cancelled',
  CheckoutExpired: 'checkout-expired',
  PaymentConfirmed: 'payment-confirmed',
  PaymentUnderRiskAnalysis: 'payment-under-risk-analysis',
  PaymentDeclined: 'payment-declined',
  PixAuthorizationChanged: 'pix-authorization-changed',
} as const

export type BillingProviderEventType =
  (typeof BillingProviderEventType)[keyof typeof BillingProviderEventType]
