import { randomUUID } from 'node:crypto'

import type { INestApplication, Type } from '@nestjs/common'
import type { TestingModuleBuilder } from '@nestjs/testing'
import type { Subscription } from '@scoops/core/billing/domain/entities'
import { SubscriptionFaker } from '@scoops/core/billing/domain/entities/fakers'
import type {
  SubscriptionsRepository,
  TrialEligibilitiesRepository,
} from '@scoops/core/billing/interfaces'
import {
  EstablishmentFaker,
  UserFaker,
} from '@scoops/core/identity/domain/entities/fakers'
import { UserProfile } from '@scoops/core/identity/domain/structures'
import { eq, sql } from 'drizzle-orm'
import type { EventPayload, InngestFunction } from 'inngest'

import { BillingModule } from '@/billing/billing.module'
import { BILLING_REPOSITORIES } from '@/billing/constants'
import { trialEligibilityModel } from '@/billing/database/drizzle/models/trial-eligibility-model'
import { IDENTITY_PROVIDERS } from '@/identity/constants'
import { IdentitySeeder } from '@/identity/database/identity-seeder'
import type { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { IdentityModule } from '@/identity/identity.module'
import { BetterAuthSessionIssuer } from '@/identity/provision/auth'
import { eventModel } from '@/shared/database/drizzle/models/event-model'
import { InngestClient } from '@/shared/messaging/inngest/inngest-client'
import { InngestFixture } from '@/shared/messaging/inngest/inngest-fixture'
import type { InngestJob } from '@/shared/messaging/inngest/inngest-job'
import { InngestModule } from '@/shared/messaging/inngest/inngest.module'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'
import { RestFixture } from '@/shared/rest/tests/rest-fixture'
import { SharedModule } from '@/shared/shared.module'

type InngestJobType<T extends InngestJob> = Type<T> & { readonly ID: string }

const BILLING_FIXTURE_IMPORTS = [
  SharedModule,
  IdentityModule,
  BillingModule,
  InngestModule.forRoot({ functions: [] }),
]

const TEST_ENVIRONMENT = {
  SCOOPS_SERVER_APP_MODE: 'test',
  SCOOPS_EMAIL_PROVIDER: 'smtp',
  // The Server CI value, so stored hashes can be asserted against known vectors.
  SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET:
    'scoops-ci-billing-trial-email-hash-secret-at-least-32-characters',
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

  private constructor(
    private readonly restFixture: RestFixture,
    private readonly originalEnvironment: ReadonlyMap<string, string | undefined>,
    private readonly inngestFixture?: InngestFixture,
  ) {}

  static async register<T extends InngestJob = InngestJob>(
    target: BetterAuthFixture | { readonly inngestJob: InngestJobType<T> },
  ): Promise<BillingModuleFixture> {
    const originalEnvironment = BillingModuleFixture.applyEnvironment()

    try {
      if ('inngestJob' in target) {
        return await BillingModuleFixture.registerInngestJob(
          target.inngestJob,
          originalEnvironment,
        )
      }

      const restFixture = await RestFixture.register(
        { imports: BILLING_FIXTURE_IMPORTS },
        (builder: TestingModuleBuilder) =>
          builder
            .overrideProvider(IDENTITY_PROVIDERS.authIdentity)
            .useValue(target)
            .overrideProvider(IDENTITY_PROVIDERS.betterAuthSessionVerifier)
            .useValue(target)
            .overrideProvider(BetterAuthSessionIssuer)
            .useValue(target),
      )

      return new BillingModuleFixture(restFixture, originalEnvironment)
    } catch (error) {
      BillingModuleFixture.restoreEnvironment(originalEnvironment)
      throw error
    }
  }

  private static async registerInngestJob<T extends InngestJob>(
    inngestJob: InngestJobType<T>,
    originalEnvironment: ReadonlyMap<string, string | undefined>,
  ): Promise<BillingModuleFixture> {
    let restFixture: RestFixture | undefined
    const inngestFixture = new InngestFixture({
      functionId: inngestJob.ID,
      createJob: async (client) => {
        restFixture = await RestFixture.register(
          { imports: BILLING_FIXTURE_IMPORTS },
          (builder) => builder.overrideProvider(InngestClient).useValue(client),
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

    return new BillingModuleFixture(restFixture, originalEnvironment, inngestFixture)
  }

  private static applyEnvironment(): ReadonlyMap<string, string | undefined> {
    const originalEnvironment = new Map<string, string | undefined>()

    for (const [key, value] of Object.entries(TEST_ENVIRONMENT)) {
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

  get subscriptions(): SubscriptionsRepository {
    return this.restFixture.get(BILLING_REPOSITORIES.subscriptions)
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

  seedSubscription(overrides: Partial<Subscription> = {}): Promise<Subscription> {
    return this.subscriptions.add(
      SubscriptionFaker.fake({
        establishmentId: BillingModuleFixture.accounts.establishmentId,
        ...overrides,
      }),
    )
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
    return this.requireInngestFixture()
      .database.select()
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

    if (errors.length > 0)
      throw new AggregateError(errors, 'Failed to close the Billing fixture.')
  }

  private requireInngestFixture(): InngestFixture {
    if (!this.inngestFixture)
      throw new Error('O fixture de Billing não possui um job do Inngest.')
    return this.inngestFixture
  }
}
