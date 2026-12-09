import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import type { DrizzleBillingProfile } from '@/billing/database/drizzle/types'

export class DrizzleBillingProfileMapper {
  static toDomain(record: DrizzleBillingProfile): BillingProfile {
    return {
      id: record.id,
      establishmentId: record.establishmentId,
      holderType: record.holderType,
      holderName: record.holderName,
      taxId: record.taxId,
      billingEmail: record.billingEmail,
      phone: record.phone,
      address: record.address,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }
  }
}
