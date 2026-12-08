import { Module } from '@nestjs/common'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'

import { BILLING_PROVIDERS } from '@/billing/constants'
import { AsaasBillingProvider } from '@/billing/provision/asaas-billing-provider'
import { HmacTrialEmailHashProvider } from '@/billing/provision/hmac-trial-email-hash-provider'
import { EnvProvider } from '@/shared/provision/env/env-provider'
import { ProvisionModule } from '@/shared/provision/provision.module'
import { TELEMETRY } from '@/shared/provision/telemetry/sentry-telemetry-provider'

const ASAAS_REQUEST_TIMEOUT_MS = 10_000

@Module({
  imports: [ProvisionModule],
  providers: [
    HmacTrialEmailHashProvider,
    {
      provide: BILLING_PROVIDERS.trialEmailHash,
      useExisting: HmacTrialEmailHashProvider,
    },
    {
      provide: BILLING_PROVIDERS.billing,
      inject: [EnvProvider, TELEMETRY],
      useFactory: (envProvider: EnvProvider, telemetry: TelemetryProvider) =>
        new AsaasBillingProvider(envProvider, telemetry, ASAAS_REQUEST_TIMEOUT_MS),
    },
  ],
  exports: [BILLING_PROVIDERS.trialEmailHash, BILLING_PROVIDERS.billing],
})
export class BillingProvisionModule {}
