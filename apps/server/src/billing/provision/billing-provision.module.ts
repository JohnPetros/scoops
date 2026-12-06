import { Module } from '@nestjs/common'

import { BILLING_PROVIDERS } from '@/billing/constants'
import { HmacTrialEmailHashProvider } from '@/billing/provision/hmac-trial-email-hash-provider'
import { ProvisionModule } from '@/shared/provision/provision.module'

@Module({
  imports: [ProvisionModule],
  providers: [
    HmacTrialEmailHashProvider,
    {
      provide: BILLING_PROVIDERS.trialEmailHash,
      useExisting: HmacTrialEmailHashProvider,
    },
  ],
  exports: [BILLING_PROVIDERS.trialEmailHash],
})
export class BillingProvisionModule {}
