import type { BillingAccess } from '#billing/domain/structures/billing-access.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
}

export class GetBillingAccessUseCase implements UseCase<Request, BillingAccess> {
  private readonly billingAccess = new BillingAccessStrategy()

  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async execute({ establishmentId }: Request): Promise<BillingAccess> {
    const subscription =
      await this.subscriptionsRepository.findByEstablishmentId(establishmentId)

    return this.billingAccess.execute({
      subscription,
      now: this.datetimeProvider.now(),
    })
  }
}
