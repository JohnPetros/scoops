import { faker } from '@faker-js/faker'
import type { BillingProfile } from '#billing/domain/entities/billing-profile.ts'
import { BillingHolderType } from '#billing/domain/structures/billing-holder-type.ts'
import { BrazilianState } from '#billing/domain/structures/brazilian-state.ts'

export class BillingProfileFaker {
  static fake(overrides: Partial<BillingProfile> = {}): BillingProfile {
    return {
      id: faker.string.uuid(),
      establishmentId: faker.string.uuid(),
      holderType: BillingHolderType.Company,
      holderName: faker.company.name(),
      taxId: '11222333000181',
      billingEmail: faker.internet.email(),
      phone: '11987654321',
      address: {
        street: faker.location.street(),
        number: '120',
        neighborhood: faker.location.county(),
        city: faker.location.city(),
        state: BrazilianState.SP,
        postalCode: '01310100',
        country: 'BR',
      },
      createdAt: new Date('2026-06-05T13:00:00.000Z'),
      updatedAt: new Date('2026-06-05T13:00:00.000Z'),
      ...overrides,
    }
  }

  static fakeMany(count = 10): BillingProfile[] {
    return Array.from({ length: count }, () => BillingProfileFaker.fake())
  }
}
