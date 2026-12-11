import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { BillingAccess } from '#billing/domain/structures/billing-access.ts'
import { BillingAccessLevel } from '#billing/domain/structures/billing-access-level.ts'
import { BillingAccessPendingStatus } from '#billing/domain/structures/billing-access-status.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type { BusinessRuleStrategy } from '#shared/domain/strategies/business-rule-strategy.ts'

type Input = {
  subscription: Subscription | undefined
  now: Date
}

export class BillingAccessStrategy implements BusinessRuleStrategy<Input, BillingAccess> {
  execute({ subscription, now }: Input): BillingAccess {
    if (!subscription) {
      return { level: BillingAccessLevel.Restricted, status: BillingAccessPendingStatus }
    }

    if (this.isBlocked(subscription, now)) {
      return { level: BillingAccessLevel.Restricted, status: SubscriptionStatus.Blocked }
    }

    return { level: this.getLevel(subscription, now), status: subscription.status }
  }

  private isBlocked(subscription: Subscription, now: Date): boolean {
    if (subscription.status === SubscriptionStatus.Blocked) return true
    if (this.hasCancelledCycleEnded(subscription, now)) return true

    return (
      subscription.status === SubscriptionStatus.Trial &&
      this.hasReached(subscription.trialEndsAt, now)
    )
  }

  private hasCancelledCycleEnded(subscription: Subscription, now: Date): boolean {
    return (
      subscription.status === SubscriptionStatus.CancellationScheduled &&
      this.hasReached(subscription.cancellationScheduledAt, now)
    )
  }

  private getLevel(subscription: Subscription, now: Date): BillingAccessLevel {
    if (subscription.status === SubscriptionStatus.Deleted) return BillingAccessLevel.None

    if (subscription.status === SubscriptionStatus.DeletionScheduled) {
      return BillingAccessLevel.Restricted
    }

    return this.isAwaitingInitialPayment(subscription, now)
      ? BillingAccessLevel.Restricted
      : BillingAccessLevel.Full
  }

  private isAwaitingInitialPayment(subscription: Subscription, now: Date): boolean {
    if (subscription.status !== SubscriptionStatus.InitialPaymentPending) return false

    return !subscription.trialEndsAt || this.hasReached(subscription.trialEndsAt, now)
  }

  private hasReached(instant: Date | undefined, now: Date): boolean {
    return instant !== undefined && instant.getTime() <= now.getTime()
  }
}
