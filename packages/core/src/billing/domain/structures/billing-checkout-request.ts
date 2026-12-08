import type { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'

export type BillingCheckoutRequest = {
  readonly checkoutId: string
  readonly paymentMethod: PaymentMethodType
  readonly providerCustomerId: string
  readonly amount: number
  readonly firstDueDate: Date
  readonly minutesToExpire: number
  readonly returnUrls: {
    readonly success: string
    readonly cancelled: string
    readonly expired: string
  }
}
