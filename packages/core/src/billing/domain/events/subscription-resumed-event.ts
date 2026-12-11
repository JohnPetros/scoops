import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { Event } from '#shared/domain/events/event.ts'

export class SubscriptionResumedEvent extends Event<{
  subscriptionId: Subscription['id']
  establishmentId: Subscription['establishmentId']
  resumedAt: Date
}> {
  static readonly _NAME = 'billing/subscription.resumed'

  constructor(payload: SubscriptionResumedEvent['payload']) {
    super(SubscriptionResumedEvent._NAME, payload)
  }
}
