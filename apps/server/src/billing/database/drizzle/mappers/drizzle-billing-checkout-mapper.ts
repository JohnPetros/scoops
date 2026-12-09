import type { BillingCheckout } from '@scoops/core/billing/domain/entities'

import type { DrizzleBillingCheckout } from '@/billing/database/drizzle/types'

export class DrizzleBillingCheckoutMapper {
  static toDomain(record: DrizzleBillingCheckout): BillingCheckout {
    return {
      id: record.id,
      establishmentId: record.establishmentId,
      paymentMethod: record.paymentMethod,
      status: record.status,
      previousSubscriptionStatus: record.previousSubscriptionStatus,
      providerCheckoutId: record.providerCheckoutId ?? undefined,
      providerSubscriptionId: record.providerSubscriptionId ?? undefined,
      providerPaymentId: record.providerPaymentId ?? undefined,
      url: record.url ?? undefined,
      expiresAt: record.expiresAt,
      settledAt: record.settledAt ?? undefined,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }
  }
}
