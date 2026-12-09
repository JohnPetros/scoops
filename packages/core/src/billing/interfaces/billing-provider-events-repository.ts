import type { BillingProviderEvent } from '#billing/domain/structures/billing-provider-event.ts'

export interface BillingProviderEventsRepository {
  add(event: BillingProviderEvent & { establishmentId?: string }): Promise<boolean>
  removeAll(): Promise<void>
}
