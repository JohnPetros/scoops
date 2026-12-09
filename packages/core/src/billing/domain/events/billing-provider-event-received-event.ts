import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { BillingProviderEvent } from '#billing/domain/structures/billing-provider-event.ts'
import { Event } from '#shared/domain/events/event.ts'

export class BillingProviderEventReceivedEvent extends Event<{
  establishmentId: BillingCheckout['establishmentId']
  providerEventId: BillingProviderEvent['providerEventId']
  type: BillingProviderEvent['type']
  checkoutId?: BillingCheckout['id']
  providerSubscriptionId?: BillingProviderEvent['providerSubscriptionId']
}> {
  static readonly _NAME = 'billing/provider-event.received'

  constructor(payload: BillingProviderEventReceivedEvent['payload']) {
    super(BillingProviderEventReceivedEvent._NAME, payload)
  }
}
