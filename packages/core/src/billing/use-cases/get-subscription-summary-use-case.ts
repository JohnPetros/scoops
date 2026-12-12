import { SubscriptionSummaryStrategy } from '#billing/domain/strategies/subscription-summary-strategy.ts'
import type { SubscriptionSummary } from '#billing/domain/structures/subscription-summary.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type { SubscriptionCancellationsRepository } from '#billing/interfaces/subscription-cancellations-repository.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
}

export class GetSubscriptionSummaryUseCase
  implements UseCase<Request, SubscriptionSummary>
{
  private readonly subscriptionSummary = new SubscriptionSummaryStrategy()

  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly billingCheckoutsRepository: BillingCheckoutsRepository,
    private readonly subscriptionCancellationsRepository: SubscriptionCancellationsRepository,
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async execute({ establishmentId }: Request): Promise<SubscriptionSummary> {
    const subscription =
      await this.subscriptionsRepository.findByEstablishmentId(establishmentId)
    const latestCheckout =
      await this.billingCheckoutsRepository.findLatestByEstablishmentId(establishmentId)
    const latestCancellation =
      subscription &&
      (await this.subscriptionCancellationsRepository.findLatestBySubscriptionId(
        subscription.id,
      ))

    return this.subscriptionSummary.execute({
      subscription,
      latestCheckout,
      latestCancellation,
      now: this.datetimeProvider.now(),
    })
  }
}
