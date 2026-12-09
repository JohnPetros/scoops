export const BillingCheckoutStatus = {
  Open: 'open',
  Paid: 'paid',
  Declined: 'declined',
  Cancelled: 'cancelled',
  Expired: 'expired',
} as const

export type BillingCheckoutStatus =
  (typeof BillingCheckoutStatus)[keyof typeof BillingCheckoutStatus]
