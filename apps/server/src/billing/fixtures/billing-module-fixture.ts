import { randomUUID } from 'node:crypto'

import type { INestApplication, Type } from '@nestjs/common'
import type { TestingModuleBuilder } from '@nestjs/testing'
import type {
  Subscription,
  SubscriptionCancellation,
} from '@scoops/core/billing/domain/entities'
import {
  SubscriptionCancellationFaker,
  SubscriptionFaker,
} from '@scoops/core/billing/domain/entities/fakers'
import {
  PaymentMethodStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type {
  SubscriptionCancellationsRepository,
  SubscriptionChangeLock,
  SubscriptionsRepository,
  TrialEligibilitiesRepository,
} from '@scoops/core/billing/interfaces'
import {
  EstablishmentFaker,
  UserFaker,
} from '@scoops/core/identity/domain/entities/fakers'
import { UserProfile } from '@scoops/core/identity/domain/structures'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'
import { eq, sql } from 'drizzle-orm'
import type { EventPayload, InngestFunction } from 'inngest'

import { BillingModule } from '@/billing/billing.module'
import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { subscriptionCancellationModel } from '@/billing/database/drizzle/models/subscription-cancellation-model'
import { trialEligibilityModel } from '@/billing/database/drizzle/models/trial-eligibility-model'
import { AsaasStubServer } from '@/billing/fixtures/asaas-stub-server'
import { AsaasBillingProvider } from '@/billing/provision/asaas-billing-provider'
import { IDENTITY_PROVIDERS } from '@/identity/constants'
import { IdentitySeeder } from '@/identity/database/identity-seeder'
import type { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { IdentityModule } from '@/identity/identity.module'
import { BetterAuthSessionIssuer } from '@/identity/provision/auth'
import { DrizzleClient } from '@/shared/database/drizzle/drizzle-client'
import { eventModel } from '@/shared/database/drizzle/models/event-model'
import { InngestClient } from '@/shared/messaging/inngest/inngest-client'
import { InngestFixture } from '@/shared/messaging/inngest/inngest-fixture'
import type { InngestJob } from '@/shared/messaging/inngest/inngest-job'
import { InngestModule } from '@/shared/messaging/inngest/inngest.module'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'
import { EnvProvider } from '@/shared/provision/env/env-provider'
import { TELEMETRY } from '@/shared/provision/telemetry/sentry-telemetry-provider'
import { RestFixture } from '@/shared/rest/tests/rest-fixture'
import { SharedModule } from '@/shared/shared.module'

type InngestJobType<T extends InngestJob> = Type<T> & { readonly ID: string }

const BILLING_FIXTURE_IMPORTS = [
  SharedModule,
  IdentityModule,
  BillingModule,
  InngestModule.forRoot({ functions: [] }),
]

const ASAAS_TEST_TIMEOUT_MS = 200
const PENDING_CHARGE_DUE_DATES = ['2026-07-15', '2026-08-15'] as const

const ASAAS_TEST_CREDENTIALS = {
  apiKey: 'asaas-test-api-key-for-the-local-stub',
  webhookToken: 'asaas-test-webhook-token-with-at-least-32-characters',
} as const

const TEST_ENVIRONMENT = {
  SCOOPS_SERVER_APP_MODE: 'test',
  SCOOPS_EMAIL_PROVIDER: 'smtp',
  // The Server CI value, so stored hashes can be asserted against known vectors.
  SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET:
    'scoops-ci-billing-trial-email-hash-secret-at-least-32-characters',
  ASAAS_API_KEY: ASAAS_TEST_CREDENTIALS.apiKey,
  ASAAS_WEBHOOK_TOKEN: ASAAS_TEST_CREDENTIALS.webhookToken,
} as const

export class BillingModuleFixture {
  static readonly accounts = {
    establishmentId: '71000000-0000-4000-8000-000000000001',
    managerId: '71000000-0000-4000-8000-000000000002',
    managerToken: 'billing-manager-token',
    operatorId: '71000000-0000-4000-8000-000000000003',
    operatorToken: 'billing-operator-token',
    foreignEstablishmentId: '72000000-0000-4000-8000-000000000001',
    foreignManagerId: '72000000-0000-4000-8000-000000000002',
    foreignManagerToken: 'billing-foreign-manager-token',
    foreignOperatorId: '72000000-0000-4000-8000-000000000003',
    foreignOperatorToken: 'billing-foreign-operator-token',
  } as const

  static readonly asaas = ASAAS_TEST_CREDENTIALS

  private constructor(
    private readonly restFixture: RestFixture,
    private readonly originalEnvironment: ReadonlyMap<string, string | undefined>,
    private readonly asaasStubServer: AsaasStubServer,
    private readonly inngestFixture?: InngestFixture,
  ) {}

  static async register<T extends InngestJob = InngestJob>(
    target: BetterAuthFixture | { readonly inngestJob: InngestJobType<T> },
  ): Promise<BillingModuleFixture> {
    const asaasStubServer = await AsaasStubServer.register()
    const originalEnvironment = BillingModuleFixture.applyEnvironment(asaasStubServer.url)

    try {
      if ('inngestJob' in target) {
        return await BillingModuleFixture.registerInngestJob(
          target.inngestJob,
          originalEnvironment,
          asaasStubServer,
        )
      }

      const restFixture = await RestFixture.register(
        { imports: BILLING_FIXTURE_IMPORTS },
        (builder: TestingModuleBuilder) =>
          BillingModuleFixture.overrideAsaasProvider(
            builder
              .overrideProvider(IDENTITY_PROVIDERS.authIdentity)
              .useValue(target)
              .overrideProvider(IDENTITY_PROVIDERS.betterAuthSessionVerifier)
              .useValue(target)
              .overrideProvider(BetterAuthSessionIssuer)
              .useValue(target),
          ),
      )

      return new BillingModuleFixture(restFixture, originalEnvironment, asaasStubServer)
    } catch (error) {
      BillingModuleFixture.restoreEnvironment(originalEnvironment)
      await asaasStubServer.close()
      throw error
    }
  }

  private static overrideAsaasProvider(
    builder: TestingModuleBuilder,
  ): TestingModuleBuilder {
    // biome-ignore lint/correctness/useHookAtTopLevel: Nest provider override is not a React hook.
    return builder.overrideProvider(BILLING_PROVIDERS.billing).useFactory({
      factory: (envProvider: EnvProvider, telemetry: TelemetryProvider) =>
        new AsaasBillingProvider(envProvider, telemetry, ASAAS_TEST_TIMEOUT_MS),
      inject: [EnvProvider, TELEMETRY],
    })
  }

  private static async registerInngestJob<T extends InngestJob>(
    inngestJob: InngestJobType<T>,
    originalEnvironment: ReadonlyMap<string, string | undefined>,
    asaasStubServer: AsaasStubServer,
  ): Promise<BillingModuleFixture> {
    let restFixture: RestFixture | undefined
    const inngestFixture = new InngestFixture({
      functionId: inngestJob.ID,
      createJob: async (client) => {
        restFixture = await RestFixture.register(
          { imports: BILLING_FIXTURE_IMPORTS },
          (builder) =>
            BillingModuleFixture.overrideAsaasProvider(
              builder.overrideProvider(InngestClient).useValue(client),
            ),
        )
        return restFixture.get(inngestJob)
      },
    })

    try {
      await inngestFixture.setup()
    } catch (error) {
      await restFixture?.close()
      throw error
    }

    if (!restFixture) {
      await inngestFixture.teardown()
      throw new Error('O fixture de Billing não foi registrado no Inngest.')
    }

    return new BillingModuleFixture(
      restFixture,
      originalEnvironment,
      asaasStubServer,
      inngestFixture,
    )
  }

  private static applyEnvironment(
    asaasApiUrl: string,
  ): ReadonlyMap<string, string | undefined> {
    const originalEnvironment = new Map<string, string | undefined>()

    for (const [key, value] of Object.entries({
      ...TEST_ENVIRONMENT,
      ASAAS_API_URL: asaasApiUrl,
    })) {
      originalEnvironment.set(key, process.env[key])
      process.env[key] = value
    }

    return originalEnvironment
  }

  private static restoreEnvironment(
    originalEnvironment: ReadonlyMap<string, string | undefined>,
  ) {
    for (const [key, value] of originalEnvironment) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }

  get app(): INestApplication {
    return this.restFixture.app
  }

  get asaasStub(): AsaasStubServer {
    return this.asaasStubServer
  }

  get telemetry(): TelemetryProvider {
    return this.restFixture.get<TelemetryProvider>(TELEMETRY)
  }

  get subscriptions(): SubscriptionsRepository {
    return this.restFixture.get(BILLING_REPOSITORIES.subscriptions)
  }

  get subscriptionCancellations(): SubscriptionCancellationsRepository {
    return this.restFixture.get(BILLING_REPOSITORIES.subscriptionCancellations)
  }

  get subscriptionChangeLock(): SubscriptionChangeLock {
    return this.restFixture.get(BILLING_REPOSITORIES.subscriptionChangeLock)
  }

  get trialEligibilities(): TrialEligibilitiesRepository {
    return this.restFixture.get(BILLING_REPOSITORIES.trialEligibilities)
  }

  get datetimeProvider(): DatetimeProvider {
    return this.restFixture.get(DatetimeProvider)
  }

  get idProvider() {
    return { generate: randomUUID }
  }

  get inngestFunctionOptions(): InngestFunction.Options {
    return this.requireInngestFixture().functionOptions
  }

  get<T>(typeOrToken: Type<T> | string | symbol): T {
    return this.restFixture.get<T>(typeOrToken)
  }

  runInngest(event: EventPayload) {
    return this.requireInngestFixture().run(event)
  }

  sendInngest(event: EventPayload) {
    return this.requireInngestFixture().send(event)
  }

  seedSubscription(overrides: Partial<Subscription> = {}): Promise<Subscription> {
    return this.subscriptions.add(
      SubscriptionFaker.fake({
        establishmentId: BillingModuleFixture.accounts.establishmentId,
        ...overrides,
      }),
    )
  }

  // A card subscription paid on 15 June 2026, renewing on 15 July.
  seedActiveSubscription(overrides: Partial<Subscription> = {}): Promise<Subscription> {
    const establishmentId =
      overrides.establishmentId ?? BillingModuleFixture.accounts.establishmentId

    return this.seedSubscription({
      status: SubscriptionStatus.Active,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
      currentPeriodStartedAt: new Date('2026-06-15T00:00:00.000Z'),
      currentPeriodEndsAt: new Date('2026-07-15T00:00:00.000Z'),
      providerCustomerId: `cus_${establishmentId}`,
      providerSubscriptionId: `sub_${establishmentId}`,
      paymentMethod: {
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
        brand: 'VISA',
        lastFourDigits: '4242',
      },
      ...overrides,
      establishmentId,
    })
  }

  async seedSubscriptionCancellation(
    subscription: Subscription,
    overrides: Partial<SubscriptionCancellation> = {},
  ): Promise<SubscriptionCancellation> {
    const cancellation = SubscriptionCancellationFaker.fake({
      subscriptionId: subscription.id,
      establishmentId: subscription.establishmentId,
      requestedByUserId: BillingModuleFixture.accounts.managerId,
      ...overrides,
    })
    const added = await this.subscriptionCancellations.add(cancellation)

    if (!cancellation.resumedAt) return added

    return this.subscriptionCancellations.replace(added.id, {
      resumedAt: cancellation.resumedAt,
    })
  }

  // Charges held by the Asaas stub, which lists, removes and restores them.
  seedPendingCharges(
    subscription: Subscription,
    dueDates: readonly string[] = PENDING_CHARGE_DUE_DATES,
  ): string[] {
    return dueDates.map((dueDate) =>
      String(
        this.asaasStubServer.storePayment({
          subscription: subscription.providerSubscriptionId,
          customer: subscription.providerCustomerId,
          dueDate,
        }).id,
      ),
    )
  }

  // Raw rows, so a test can prove which columns and values are persisted.
  findSubscriptionCancellationRows() {
    return this.restFixture
      .get(DrizzleClient)
      .requireDatabase()
      .select()
      .from(subscriptionCancellationModel)
  }

  // Raw rows, so a test can prove which columns and values are persisted.
  findTrialEligibilityRows() {
    return this.requireInngestFixture().database.select().from(trialEligibilityModel)
  }

  // Fault injection: the next `times` eligibility inserts fail with `sqlState`.
  // A sequence is not transactional, so rolled back attempts are still counted.
  async failTrialEligibilityWrites(
    sqlState: '40001' | '40P01' | 'P0001',
    times: number,
  ): Promise<void> {
    const { database } = this.requireInngestFixture()

    await this.restoreTrialEligibilityWrites()
    await database.execute(sql`CREATE SEQUENCE trial_write_attempts`)
    await database.execute(
      sql.raw(`
        CREATE FUNCTION fail_trial_write() RETURNS trigger AS $$
        BEGIN
          IF nextval('trial_write_attempts') <= ${times} THEN
            RAISE EXCEPTION 'injected write failure' USING ERRCODE = '${sqlState}';
          END IF;
          RETURN NEW;
        END $$ LANGUAGE plpgsql
      `),
    )
    await database.execute(sql`
      CREATE TRIGGER fail_trial_write BEFORE INSERT ON billing_trial_eligibilities
      FOR EACH ROW EXECUTE FUNCTION fail_trial_write()
    `)
  }

  async countTrialEligibilityWriteAttempts(): Promise<number> {
    const result = await this.requireInngestFixture().database.execute(
      sql`SELECT last_value FROM trial_write_attempts`,
    )

    return Number(result[0]?.last_value)
  }

  async restoreTrialEligibilityWrites(): Promise<void> {
    const { database } = this.requireInngestFixture()

    await database.execute(
      sql`DROP TRIGGER IF EXISTS fail_trial_write ON billing_trial_eligibilities`,
    )
    await database.execute(sql`DROP FUNCTION IF EXISTS fail_trial_write()`)
    await database.execute(sql`DROP SEQUENCE IF EXISTS trial_write_attempts`)
  }

  findOutboxEvents(eventName: string) {
    return this.restFixture
      .get(DrizzleClient)
      .requireDatabase()
      .select()
      .from(eventModel)
      .where(eq(eventModel.eventName, eventName))
  }

  async seedAccounts(): Promise<void> {
    const ids = BillingModuleFixture.accounts
    await this.restFixture.get<IdentitySeeder>(IdentitySeeder).run({
      establishments: [
        EstablishmentFaker.fake({ id: ids.establishmentId, name: 'Scoops Centro' }),
        EstablishmentFaker.fake({
          id: ids.foreignEstablishmentId,
          name: 'Scoops Foreign',
        }),
      ],
      users: [
        UserFaker.fake({
          id: ids.managerId,
          establishmentId: ids.establishmentId,
          email: 'billing.manager@example.com',
          profile: UserProfile.Manager,
        }),
        UserFaker.fake({
          id: ids.operatorId,
          establishmentId: ids.establishmentId,
          email: 'billing.operator@example.com',
          profile: UserProfile.Operator,
        }),
        UserFaker.fake({
          id: ids.foreignManagerId,
          establishmentId: ids.foreignEstablishmentId,
          email: 'billing.foreign.manager@example.com',
          profile: UserProfile.Manager,
        }),
        UserFaker.fake({
          id: ids.foreignOperatorId,
          establishmentId: ids.foreignEstablishmentId,
          email: 'billing.foreign.operator@example.com',
          profile: UserProfile.Operator,
        }),
      ],
      registrationAttempts: [],
    })
  }

  authenticate(auth: BetterAuthFixture) {
    const ids = BillingModuleFixture.accounts
    auth.setUser(ids.managerToken, {
      id: ids.managerId,
      email: 'billing.manager@example.com',
    })
    auth.setUser(ids.operatorToken, {
      id: ids.operatorId,
      email: 'billing.operator@example.com',
    })
    auth.setUser(ids.foreignManagerToken, {
      id: ids.foreignManagerId,
      email: 'billing.foreign.manager@example.com',
    })
    auth.setUser(ids.foreignOperatorToken, {
      id: ids.foreignOperatorId,
      email: 'billing.foreign.operator@example.com',
    })
  }

  async reset(auth: BetterAuthFixture): Promise<void> {
    auth.clear()
    await this.resetDatabase()
    await this.seedAccounts()
    this.authenticate(auth)
  }

  resetDatabase() {
    return this.restFixture.resetDatabase()
  }

  async close(): Promise<void> {
    const errors: unknown[] = []

    try {
      await this.inngestFixture?.teardown()
    } catch (error) {
      errors.push(error)
    }

    try {
      await this.restFixture.close()
    } catch (error) {
      errors.push(error)
    } finally {
      BillingModuleFixture.restoreEnvironment(this.originalEnvironment)
    }

    try {
      await this.asaasStubServer.close()
    } catch (error) {
      errors.push(error)
    }

    if (errors.length > 0)
      throw new AggregateError(errors, 'Failed to close the Billing fixture.')
  }

  private requireInngestFixture(): InngestFixture {
    if (!this.inngestFixture)
      throw new Error('O fixture de Billing não possui um job do Inngest.')
    return this.inngestFixture
  }
}
