import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import { ScoopsCompletePlan } from '#billing/domain/structures/billing-plan.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type { SubscriptionSummary } from '#billing/domain/structures/subscription-summary.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
}

export class GetSubscriptionSummaryUseCase
  implements UseCase<Request, SubscriptionSummary>
{
  private readonly billingAccess = new BillingAccessStrategy()

  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly billingCheckoutsRepository: BillingCheckoutsRepository,
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async execute({ establishmentId }: Request): Promise<SubscriptionSummary> {
    const subscription =
      await this.subscriptionsRepository.findByEstablishmentId(establishmentId)
    const latestCheckout =
      await this.billingCheckoutsRepository.findLatestByEstablishmentId(establishmentId)
    const { status } = this.billingAccess.execute({
      subscription,
      now: this.datetimeProvider.now(),
    })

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

  private isTrialUsedByEmail(subscription: Subscription | undefined): boolean {
    return (
      subscription?.status === SubscriptionStatus.Blocked && !subscription.trialStartedAt
    )
  }
}
