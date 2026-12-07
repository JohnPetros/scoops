import { BillingAccessStrategy } from '@scoops/core/billing/domain/strategies'
import { BillingAccessLevel } from '@scoops/core/billing/domain/structures'
import type { SubscriptionsRepository } from '@scoops/core/billing/interfaces'
import type { BillingAccessProvider } from '@scoops/core/identity/interfaces'
import { Inject, Injectable } from '@nestjs/common'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'

@Injectable()
export class BillingGlobalSearchProvider implements BillingAccessProvider {
  private readonly accessStrategy = new BillingAccessStrategy()

  constructor(
    @Inject(BILLING_REPOSITORIES.subscriptions)
    private readonly subscriptionsRepository: SubscriptionsRepository,
    @Inject(DatetimeProvider)
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async hasOperationalAccess(establishmentId: string): Promise<boolean> {
    const subscription =
      await this.subscriptionsRepository.findByEstablishmentId(establishmentId)
    const { level } = this.accessStrategy.execute({
      subscription,
      now: this.datetimeProvider.now(),
    })

    return level === BillingAccessLevel.Full
  }
}
