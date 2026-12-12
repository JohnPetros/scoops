import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'

import { BillingDatabaseModule } from '@/billing/database/billing-database.module'
import { BillingMessagingModule } from '@/billing/messaging/billing-messaging.module'
import { BillingProvisionModule } from '@/billing/provision/billing-provision.module'
import {
  CancelSubscriptionController,
  GetBillingAccessController,
  GetBillingProfileController,
  GetCurrentSubscriptionController,
  ReceiveAsaasWebhookController,
  ResumeSubscriptionController,
  SaveBillingProfileController,
  StartBillingCheckoutController,
} from '@/billing/rest/controllers'
import { BillingAccessGuard } from '@/billing/rest/guards/billing-access.guard'
import { ProvisionModule } from '@/shared/provision/provision.module'

@Module({
  imports: [
    BillingDatabaseModule,
    BillingProvisionModule,
    BillingMessagingModule,
    ProvisionModule,
  ],
  controllers: [
    CancelSubscriptionController,
    GetBillingAccessController,
    GetBillingProfileController,
    GetCurrentSubscriptionController,
    ReceiveAsaasWebhookController,
    ResumeSubscriptionController,
    SaveBillingProfileController,
    StartBillingCheckoutController,
  ],
  providers: [{ provide: APP_GUARD, useClass: BillingAccessGuard }],
  exports: [BillingDatabaseModule, BillingProvisionModule, BillingMessagingModule],
})
export class BillingModule {}
