import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '@scoops/core/billing/interfaces'
import { ConflictError } from '@scoops/core/shared/domain/errors'
import { Inject, Injectable } from '@nestjs/common'

import { DrizzleBillingAcceptancesRepository } from '@/billing/database/drizzle/repositories/drizzle-billing-acceptances-repository'
import { DrizzleBillingCheckoutsRepository } from '@/billing/database/drizzle/repositories/drizzle-billing-checkouts-repository'
import { DrizzleBillingProfilesRepository } from '@/billing/database/drizzle/repositories/drizzle-billing-profiles-repository'
import { DrizzleBillingProviderEventsRepository } from '@/billing/database/drizzle/repositories/drizzle-billing-provider-events-repository'
import { DrizzleSubscriptionCancellationsRepository } from '@/billing/database/drizzle/repositories/drizzle-subscription-cancellations-repository'
import { DrizzleSubscriptionsRepository } from '@/billing/database/drizzle/repositories/drizzle-subscriptions-repository'
import { DrizzleTrialEligibilitiesRepository } from '@/billing/database/drizzle/repositories/drizzle-trial-eligibilities-repository'
import {
  UnavailableChargesRepository,
  UnavailableFiscalDocumentsRepository,
} from '@/billing/database/drizzle/repositories/unavailable-billing-repositories'
import { DatabaseTransactionContext } from '@/shared/database/drizzle/database-transaction-context'
import { DrizzleClient } from '@/shared/database/drizzle/drizzle-client'
import type { DrizzleExecutor } from '@/shared/database/drizzle/drizzle-repository'
import { DrizzleEventsRepository } from '@/shared/database/drizzle/repositories/drizzle-events-repository'

@Injectable()
export class DrizzleBillingDatabase implements BillingDatabase {
  constructor(
    @Inject(DrizzleClient) private readonly drizzleClient: DrizzleClient,
    @Inject(DatabaseTransactionContext)
    private readonly transactionContext: DatabaseTransactionContext,
  ) {}

  run<Result>(
    operation: (repositories: BillingDatabaseRepositories) => Promise<Result>,
  ): Promise<Result> {
    const activeTransaction = this.transactionContext.get()

    if (activeTransaction) return operation(this.createRepositories(activeTransaction))

    return this.runWithRetry(operation, false)
  }

  private async runWithRetry<Result>(
    operation: (repositories: BillingDatabaseRepositories) => Promise<Result>,
    hasRetried: boolean,
  ): Promise<Result> {
    try {
      return await this.drizzleClient
        .requireDatabase()
        .transaction(
          async (transaction) =>
            this.transactionContext.run(transaction as DrizzleExecutor, () =>
              operation(this.createRepositories(transaction as DrizzleExecutor)),
            ),
          {
            isolationLevel: 'serializable',
            accessMode: 'read write',
          },
        )
    } catch (error) {
      if (!this.isRetryableTransactionConflict(error)) throw error
      if (hasRetried) {
        throw new ConflictError('A operação no banco de dados entrou em conflito.')
      }

      return this.runWithRetry(operation, true)
    }
  }

  private createRepositories(transaction: DrizzleExecutor): BillingDatabaseRepositories {
    return {
      subscriptionsRepository: new DrizzleSubscriptionsRepository(
        this.drizzleClient,
        transaction,
      ),
      subscriptionCancellationsRepository: new DrizzleSubscriptionCancellationsRepository(
        this.drizzleClient,
        transaction,
      ),
      trialEligibilitiesRepository: new DrizzleTrialEligibilitiesRepository(
        this.drizzleClient,
        transaction,
      ),
      eventsRepository: new DrizzleEventsRepository(this.drizzleClient, transaction),
      chargesRepository: new UnavailableChargesRepository(),
      billingProfilesRepository: new DrizzleBillingProfilesRepository(
        this.drizzleClient,
        transaction,
      ),
      fiscalDocumentsRepository: new UnavailableFiscalDocumentsRepository(),
      billingAcceptancesRepository: new DrizzleBillingAcceptancesRepository(
        this.drizzleClient,
        transaction,
      ),
      billingCheckoutsRepository: new DrizzleBillingCheckoutsRepository(
        this.drizzleClient,
        transaction,
      ),
      billingProviderEventsRepository: new DrizzleBillingProviderEventsRepository(
        this.drizzleClient,
        transaction,
      ),
    }
  }

  private isRetryableTransactionConflict(error: unknown): boolean {
    let currentError: unknown = error

    while (currentError && typeof currentError === 'object') {
      if (
        'code' in currentError &&
        (currentError.code === '40001' || currentError.code === '40P01')
      ) {
        return true
      }

      if (!('cause' in currentError)) return false
      currentError = currentError.cause
    }

    return false
  }
}
