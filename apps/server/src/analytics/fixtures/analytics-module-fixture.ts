import type { INestApplication } from '@nestjs/common'
import type { TestingModuleBuilder } from '@nestjs/testing'
import { SubscriptionFaker } from '@scoops/core/billing/domain/entities/fakers'
import type { SubscriptionsRepository } from '@scoops/core/billing/interfaces'

import { BillingModule } from '@/billing/billing.module'
import { BILLING_REPOSITORIES } from '@/billing/constants'
import { IdentityModule } from '@/identity/identity.module'
import { IDENTITY_PROVIDERS } from '@/identity/constants'
import { IdentitySeeder } from '@/identity/database/identity-seeder'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { BetterAuthSessionIssuer } from '@/identity/provision/auth'
import { InngestModule } from '@/shared/messaging/inngest/inngest.module'
import { SharedModule } from '@/shared/shared.module'

import { AnalyticsModule } from '@/analytics/analytics.module'
import { RestFixture } from '@/shared/rest/tests/rest-fixture'

const TRIAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000

export class AnalyticsModuleFixture {
  private constructor(private readonly restFixture: RestFixture) {}

  static async register(options: { auth: BetterAuthFixture }) {
    const builderSetup = (builder: TestingModuleBuilder) => {
      builder
        .overrideProvider(IDENTITY_PROVIDERS.authIdentity)
        .useValue(options.auth)
        .overrideProvider(IDENTITY_PROVIDERS.onboardingIdentity)
        .useValue(options.auth)
        .overrideProvider(IDENTITY_PROVIDERS.userAccessIdentity)
        .useValue(options.auth)
        .overrideProvider(IDENTITY_PROVIDERS.betterAuthSessionVerifier)
        .useValue(options.auth)
        .overrideProvider(BetterAuthSessionIssuer)
        .useValue(options.auth)
      return builder
    }

    const imports = [
      SharedModule,
      IdentityModule,
      BillingModule,
      AnalyticsModule,
      InngestModule.forRoot({ functions: [] }),
    ]

    return new AnalyticsModuleFixture(
      await RestFixture.register({ imports }, builderSetup),
    )
  }

  get app(): INestApplication {
    return this.restFixture.app
  }

  get subscriptions(): SubscriptionsRepository {
    return this.restFixture.get(BILLING_REPOSITORIES.subscriptions)
  }

  async seedAccounts(accounts: Parameters<IdentitySeeder['run']>[0]) {
    await this.restFixture.get<IdentitySeeder>(IdentitySeeder).run(accounts)

    for (const { id } of accounts.establishments) {
      await this.subscriptions.add(
        SubscriptionFaker.fake({
          establishmentId: id,
          trialStartedAt: new Date(),
          trialEndsAt: new Date(Date.now() + TRIAL_DURATION_MS),
        }),
      )
    }
  }

  resetDatabase() {
    return this.restFixture.resetDatabase()
  }

  async close() {
    await this.restFixture.close()
  }
}
