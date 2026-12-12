import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { SubscriptionCancellation } from '#billing/domain/entities/subscription-cancellation.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import { SubscriptionCancellationStrategy } from '#billing/domain/strategies/subscription-cancellation-strategy.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import { ScoopsCompletePlan } from '#billing/domain/structures/billing-plan.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type { SubscriptionSummary } from '#billing/domain/structures/subscription-summary.ts'
import type { BusinessRuleStrategy } from '#shared/domain/strategies/business-rule-strategy.ts'

type Input = {
  subscription: Subscription | undefined
  latestCheckout?: BillingCheckout
  latestCancellation?: SubscriptionCancellation
  now: Date
}

export class SubscriptionSummaryStrategy
  implements BusinessRuleStrategy<Input, SubscriptionSummary>
{
  private readonly billingAccess = new BillingAccessStrategy()
  private readonly subscriptionCancellation = new SubscriptionCancellationStrategy()

  execute({
    subscription,
    latestCheckout,
    latestCancellation,
    now,
  }: Input): SubscriptionSummary {
    const { status } = this.billingAccess.execute({ subscription, now })
    const { canCancel } = this.subscriptionCancellation.execute({ subscription, now })

    return {
      status,
      planCode: ScoopsCompletePlan.code,
      planName: ScoopsCompletePlan.name,
      monthlyPrice: ScoopsCompletePlan.monthlyPrice,
      trialStartedAt: subscription?.trialStartedAt,
      trialEndsAt: subscription?.trialEndsAt,
      trialUsedByEmail: this.isTrialUsedByEmail(subscription),
      currentPeriodStartedAt: subscription?.currentPeriodStartedAt,
      currentPeriodEndsAt: subscription?.currentPeriodEndsAt,
      paymentMethod: subscription?.paymentMethod,
      latestCheckout: latestCheckout && this.toLatestCheckout(latestCheckout),
      canCancel,
      ...(subscription?.cancellationScheduledAt && latestCancellation
        ? { cancellation: this.toCancellation(latestCancellation) }
        : {}),
    }
  }

  private toLatestCheckout({
    status,
    paymentMethod,
    expiresAt,
    url,
  }: BillingCheckout): NonNullable<SubscriptionSummary['latestCheckout']> {
    return {
      status,
      paymentMethod,
      expiresAt,
      ...(status === BillingCheckoutStatus.Open && url ? { url } : {}),
    }
  }

  private toCancellation({
    requestedAt,
    requestedByName,
    accessEndsAt,
  }: SubscriptionCancellation): NonNullable<SubscriptionSummary['cancellation']> {
    return { requestedAt, requestedByName, accessEndsAt }
  }

  private isTrialUsedByEmail(subscription: Subscription | undefined): boolean {
    return (
      subscription?.status === SubscriptionStatus.Blocked && !subscription.trialStartedAt
    )
  }
}
