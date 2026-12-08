import { faker } from '@faker-js/faker'
import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'

export class BillingCheckoutFaker {
  static fake(overrides: Partial<BillingCheckout> = {}): BillingCheckout {
    return {
      id: faker.string.uuid(),
      establishmentId: faker.string.uuid(),
      paymentMethod: PaymentMethodType.Card,
      status: BillingCheckoutStatus.Open,
      previousSubscriptionStatus: SubscriptionStatus.Trial,
      providerCheckoutId: faker.string.uuid(),
      url: faker.internet.url(),
      expiresAt: new Date('2026-06-05T14:00:00.000Z'),
      createdAt: new Date('2026-06-05T13:00:00.000Z'),
      updatedAt: new Date('2026-06-05T13:00:00.000Z'),
      ...overrides,
    }
  }

  static fakeMany(count = 10): BillingCheckout[] {
    return Array.from({ length: count }, () => BillingCheckoutFaker.fake())
  }
}
