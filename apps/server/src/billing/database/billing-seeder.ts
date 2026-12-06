import type {
  SubscriptionCreate,
  TrialEligibilityCreate,
} from '@scoops/core/billing/domain/entities'
import { Inject, Injectable } from '@nestjs/common'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import type {
  SubscriptionsRepository,
  TrialEligibilitiesRepository,
} from '@scoops/core/billing/interfaces'

export type BillingSeed = {
  subscriptions: SubscriptionCreate[]
  trialEligibilities: TrialEligibilityCreate[]
}

@Injectable()
export class BillingSeeder {
  constructor(
    @Inject(BILLING_REPOSITORIES.subscriptions)
    private readonly subscriptionsRepository: SubscriptionsRepository,
    @Inject(BILLING_REPOSITORIES.trialEligibilities)
    private readonly trialEligibilitiesRepository: TrialEligibilitiesRepository,
  ) {}

  async clear(): Promise<void> {
    await this.trialEligibilitiesRepository.removeAll()
    await this.subscriptionsRepository.removeAll()
  }

  async run(seed: BillingSeed): Promise<void> {
    for (const subscription of seed.subscriptions) {
      await this.subscriptionsRepository.add(subscription)
    }
    await this.trialEligibilitiesRepository.addMany(seed.trialEligibilities)
  }
}
