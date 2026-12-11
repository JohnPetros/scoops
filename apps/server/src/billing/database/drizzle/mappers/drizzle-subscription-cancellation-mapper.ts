import type { SubscriptionCancellation } from '@scoops/core/billing/domain/entities'

import type { DrizzleSubscriptionCancellation } from '@/billing/database/drizzle/types'

export class DrizzleSubscriptionCancellationMapper {
  static toDomain(record: DrizzleSubscriptionCancellation): SubscriptionCancellation {
    return {
      id: record.id,
      subscriptionId: record.subscriptionId,
      establishmentId: record.establishmentId,
      requestedByUserId: record.requestedByUserId,
      requestedByName: record.requestedByName,
      reason: record.reason ?? undefined,
      requestedAt: record.requestedAt,
      accessEndsAt: record.accessEndsAt,
      removedProviderPaymentIds: record.removedProviderPaymentIds,
      resumedAt: record.resumedAt ?? undefined,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }
  }
}
