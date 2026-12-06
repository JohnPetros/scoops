import type { TrialEligibility } from '@scoops/core/billing/domain/entities'

import type { DrizzleTrialEligibility } from '@/billing/database/drizzle/types'

export class DrizzleTrialEligibilityMapper {
  static toDomain(record: DrizzleTrialEligibility): TrialEligibility {
    return {
      id: record.id,
      emailHash: record.emailHash,
      establishmentId: record.establishmentId,
      startedAt: record.startedAt,
      endsAt: record.endsAt,
      createdAt: record.createdAt,
    }
  }
}
