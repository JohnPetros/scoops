import type { BillingAcceptance } from '@scoops/core/billing/domain/entities'

import type { DrizzleBillingAcceptance } from '@/billing/database/drizzle/types'

export class DrizzleBillingAcceptanceMapper {
  static toDomain(record: DrizzleBillingAcceptance): BillingAcceptance {
    return {
      id: record.id,
      establishmentId: record.establishmentId,
      userId: record.userId,
      termsVersion: record.termsVersion,
      privacyVersion: record.privacyVersion,
      ipAddress: record.ipAddress,
      acceptedAt: record.acceptedAt,
    }
  }
}
