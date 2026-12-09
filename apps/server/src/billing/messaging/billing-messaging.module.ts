import { Module } from '@nestjs/common'

import { BillingDatabaseModule } from '@/billing/database/billing-database.module'
import {
  ApplyBillingProviderEventJob,
  ExpireBillingCheckoutJob,
  StartTrialJob,
} from '@/billing/messaging/inngest/jobs'
import { BillingProvisionModule } from '@/billing/provision/billing-provision.module'
import { SharedMessagingModule } from '@/shared/messaging/shared-messaging.module'
import { ProvisionModule } from '@/shared/provision/provision.module'

@Module({
  imports: [
    BillingDatabaseModule,
    BillingProvisionModule,
    ProvisionModule,
    SharedMessagingModule,
  ],
  providers: [StartTrialJob, ApplyBillingProviderEventJob, ExpireBillingCheckoutJob],
  exports: [
    StartTrialJob,
    ApplyBillingProviderEventJob,
    ExpireBillingCheckoutJob,
    SharedMessagingModule,
  ],
})
export class BillingMessagingModule {}
