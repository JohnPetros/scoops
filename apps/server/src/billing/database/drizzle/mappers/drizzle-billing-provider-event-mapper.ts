import type { BillingProviderEvent } from '@scoops/core/billing/domain/structures'

import type { billingProviderEventModel } from '@/billing/database/drizzle/models/billing-provider-event-model'

export class DrizzleBillingProviderEventMapper {
  static toRecord(
    event: BillingProviderEvent & { establishmentId?: string },
  ): typeof billingProviderEventModel.$inferInsert {
    return {
      id: crypto.randomUUID(),
      providerEventId: event.providerEventId,
      providerEventType: event.providerEventType,
      type: event.type,
      establishmentId: event.establishmentId ?? null,
      providerCheckoutId: event.providerCheckoutId ?? null,
      providerPaymentId: event.providerPaymentId ?? null,
      providerSubscriptionId: event.providerSubscriptionId ?? null,
      providerCustomerId: event.providerCustomerId ?? null,
      occurredAt: event.occurredAt,
    }
  }
}
