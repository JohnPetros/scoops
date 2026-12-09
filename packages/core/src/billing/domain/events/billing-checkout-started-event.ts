import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import { Event } from '#shared/domain/events/event.ts'

export class BillingCheckoutStartedEvent extends Event<{
  checkoutId: BillingCheckout['id']
  establishmentId: BillingCheckout['establishmentId']
  expiresAt: BillingCheckout['expiresAt']
}> {
  static readonly _NAME = 'billing/checkout.started'

  constructor(payload: BillingCheckoutStartedEvent['payload']) {
    super(BillingCheckoutStartedEvent._NAME, payload)
  }
}
