import { Module } from '@nestjs/common'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { DrizzleBillingDatabase } from '@/billing/database/drizzle/drizzle-billing-database'
import {
  DrizzleSubscriptionsRepository,
  DrizzleTrialEligibilitiesRepository,
} from '@/billing/database/drizzle/repositories'
import { SharedDatabaseModule } from '@/shared/database/drizzle/database.module'
import { BillingSeeder } from '@/billing/database/billing-seeder'

@Module({
  imports: [SharedDatabaseModule],
  providers: [
    DrizzleBillingDatabase,
    DrizzleSubscriptionsRepository,
    DrizzleTrialEligibilitiesRepository,
    BillingSeeder,
    {
      provide: BILLING_REPOSITORIES.database,
      useExisting: DrizzleBillingDatabase,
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
    BILLING_REPOSITORIES.subscriptions,
    BILLING_REPOSITORIES.trialEligibilities,
    BillingSeeder,
  ],
})
export class BillingDatabaseModule {}
