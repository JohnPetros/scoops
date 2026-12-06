import { faker } from '@faker-js/faker'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { BillingPlanCode } from '#billing/domain/structures/billing-plan.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'

export class SubscriptionFaker {
  static fake(overrides: Partial<Subscription> = {}): Subscription {
    return {
      id: faker.string.uuid(),
      establishmentId: faker.string.uuid(),
      planCode: BillingPlanCode.Complete,
      status: SubscriptionStatus.Trial,
      trialStartedAt: new Date('2026-01-01T00:00:00.000Z'),
      trialEndsAt: new Date('2026-01-15T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      ...overrides,
    }
  }

  static fakeMany(count = 10): Subscription[] {
    return Array.from({ length: count }, () => SubscriptionFaker.fake())
  }
}
