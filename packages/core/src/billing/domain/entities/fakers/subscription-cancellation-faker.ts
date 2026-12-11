import { faker } from '@faker-js/faker'
import type { SubscriptionCancellation } from '#billing/domain/entities/subscription-cancellation.ts'

export class SubscriptionCancellationFaker {
  static fake(
    overrides: Partial<SubscriptionCancellation> = {},
  ): SubscriptionCancellation {
    return {
      id: faker.string.uuid(),
      subscriptionId: faker.string.uuid(),
      establishmentId: faker.string.uuid(),
      requestedByUserId: faker.string.uuid(),
      requestedByName: faker.person.fullName(),
      requestedAt: new Date('2026-07-02T12:00:00.000Z'),
      accessEndsAt: new Date('2026-07-16T03:00:00.000Z'),
      removedProviderPaymentIds: [`pay_${faker.string.alphanumeric(16)}`],
      createdAt: new Date('2026-07-02T12:00:00.000Z'),
      updatedAt: new Date('2026-07-02T12:00:00.000Z'),
      ...overrides,
    }
  }

  static fakeMany(count = 10): SubscriptionCancellation[] {
    return Array.from({ length: count }, () => SubscriptionCancellationFaker.fake())
  }
}
