import type {
  SubscriptionCreate,
  TrialEligibilityCreate,
} from '@scoops/core/billing/domain/entities'
import { Inject, Injectable } from '@nestjs/common'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import type {
  BillingAcceptancesRepository,
  BillingCheckoutsRepository,
  BillingProfilesRepository,
  BillingProviderEventsRepository,
  SubscriptionCancellationsRepository,
  SubscriptionChangeLock,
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
    @Inject(BILLING_REPOSITORIES.acceptances)
    private readonly acceptancesRepository: BillingAcceptancesRepository,
    @Inject(BILLING_REPOSITORIES.checkouts)
    private readonly checkoutsRepository: BillingCheckoutsRepository,
    @Inject(BILLING_REPOSITORIES.profiles)
    private readonly profilesRepository: BillingProfilesRepository,
    @Inject(BILLING_REPOSITORIES.providerEvents)
    private readonly providerEventsRepository: BillingProviderEventsRepository,
    @Inject(BILLING_REPOSITORIES.subscriptionCancellations)
    private readonly subscriptionCancellationsRepository: SubscriptionCancellationsRepository,
    @Inject(BILLING_REPOSITORIES.subscriptionChangeLock)
    private readonly subscriptionChangeLock: SubscriptionChangeLock,
    @Inject(BILLING_REPOSITORIES.subscriptions)
    private readonly subscriptionsRepository: SubscriptionsRepository,
    @Inject(BILLING_REPOSITORIES.trialEligibilities)
    private readonly trialEligibilitiesRepository: TrialEligibilitiesRepository,
  ) {}

  async clear(): Promise<void> {
    await this.providerEventsRepository.removeAll()
    await this.checkoutsRepository.removeAll()
    await this.acceptancesRepository.removeAll()
    await this.profilesRepository.removeAll()
    await this.trialEligibilitiesRepository.removeAll()
    await this.subscriptionChangeLock.removeAll()
    await this.subscriptionCancellationsRepository.removeAll()
    await this.subscriptionsRepository.removeAll()
  }

  async run(seed: BillingSeed): Promise<void> {
    for (const subscription of seed.subscriptions) {
      await this.subscriptionsRepository.add(subscription)
    }
    await this.trialEligibilitiesRepository.addMany(seed.trialEligibilities)
  }
}
