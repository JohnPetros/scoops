import { Module } from '@nestjs/common'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { DrizzleBillingDatabase } from '@/billing/database/drizzle/drizzle-billing-database'
import {
  DrizzleBillingAcceptancesRepository,
  DrizzleBillingCheckoutsRepository,
  DrizzleBillingProfilesRepository,
  DrizzleBillingProviderEventsRepository,
  DrizzleSubscriptionsRepository,
  DrizzleTrialEligibilitiesRepository,
} from '@/billing/database/drizzle/repositories'
import { SharedDatabaseModule } from '@/shared/database/drizzle/database.module'
import { BillingSeeder } from '@/billing/database/billing-seeder'

@Module({
  imports: [SharedDatabaseModule],
  providers: [
    DrizzleBillingDatabase,
    DrizzleBillingAcceptancesRepository,
    DrizzleBillingCheckoutsRepository,
    DrizzleBillingProfilesRepository,
    DrizzleBillingProviderEventsRepository,
    DrizzleSubscriptionsRepository,
    DrizzleTrialEligibilitiesRepository,
    BillingSeeder,
    {
      provide: BILLING_REPOSITORIES.database,
      useExisting: DrizzleBillingDatabase,
    },
    {
      provide: BILLING_REPOSITORIES.acceptances,
      useExisting: DrizzleBillingAcceptancesRepository,
    },
    {
      provide: BILLING_REPOSITORIES.checkouts,
      useExisting: DrizzleBillingCheckoutsRepository,
    },
    {
      provide: BILLING_REPOSITORIES.profiles,
      useExisting: DrizzleBillingProfilesRepository,
    },
    {
      provide: BILLING_REPOSITORIES.providerEvents,
      useExisting: DrizzleBillingProviderEventsRepository,
    },
    {
      provide: BILLING_REPOSITORIES.subscriptions,
      useExisting: DrizzleSubscriptionsRepository,
    },
    {
      provide: BILLING_REPOSITORIES.trialEligibilities,
      useExisting: DrizzleTrialEligibilitiesRepository,
    },
  ],
  exports: [
    BILLING_REPOSITORIES.database,
    BILLING_REPOSITORIES.acceptances,
    BILLING_REPOSITORIES.checkouts,
    BILLING_REPOSITORIES.profiles,
    BILLING_REPOSITORIES.providerEvents,
    BILLING_REPOSITORIES.subscriptions,
    BILLING_REPOSITORIES.trialEligibilities,
    BillingSeeder,
  ],
})
export class BillingDatabaseModule {}
