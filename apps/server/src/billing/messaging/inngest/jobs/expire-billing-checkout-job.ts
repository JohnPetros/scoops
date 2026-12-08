import { Inject, Injectable } from '@nestjs/common'
import { BillingCheckoutStartedEvent } from '@scoops/core/billing/domain/events'
import type { BillingDatabase, BillingProvider } from '@scoops/core/billing/interfaces'
import { ExpireBillingCheckoutUseCase } from '@scoops/core/billing/use-cases'
import { BadRequestError, NotFoundError } from '@scoops/core/shared/domain/errors'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'
import { billingCheckoutStartedEventSchema } from '@scoops/validation'
import { eventType, type InngestFunction, NonRetriableError } from 'inngest'

import {
  BILLING_CHECKOUT_CONCURRENCY,
  BILLING_PROVIDERS,
  BILLING_REPOSITORIES,
} from '@/billing/constants'
import { InngestClient } from '@/shared/messaging/inngest/inngest-client'
import { InngestJob } from '@/shared/messaging/inngest/inngest-job'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'
import { TELEMETRY } from '@/shared/provision/telemetry/sentry-telemetry-provider'

const ANALYSIS_RECHECK_INTERVAL = '1h'
const ANALYSIS_RECHECK_LIMIT = 24

export const billingCheckoutStartedEvent = eventType(BillingCheckoutStartedEvent._NAME, {
  schema: billingCheckoutStartedEventSchema,
})

@Injectable()
export class ExpireBillingCheckoutJob extends InngestJob {
  static readonly ID = 'billing/expire-checkout'

  readonly function: InngestFunction.Like

  private readonly useCase: ExpireBillingCheckoutUseCase

  constructor(
    @Inject(InngestClient) inngest: InngestClient,
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
    @Inject(TELEMETRY) telemetry: TelemetryProvider,
  ) {
    super(inngest, telemetry)
    this.useCase = new ExpireBillingCheckoutUseCase(
      database,
      billingProvider,
      datetimeProvider,
    )
    this.function = this.inngest.createFunction(
      {
        id: ExpireBillingCheckoutJob.ID,
        onFailure: ({ event, error }) =>
          this.recordTerminalFailure(
            ExpireBillingCheckoutJob.ID,
            event.data.run_id,
            event.data.event.ts,
            error,
          ),
        concurrency: BILLING_CHECKOUT_CONCURRENCY,
        triggers: [billingCheckoutStartedEvent],
      },
      async ({ event, step, runId }) => {
        await step.sleepUntil('wait-for-deadline', new Date(event.data.expiresAt))

        for (let check = 0; check <= ANALYSIS_RECHECK_LIMIT; check += 1) {
          const { shouldRecheck } = await step.run(
            `expire-checkout-${check}`,
            async () => {
              try {
                return await this.useCase.execute({
                  checkoutId: event.data.checkoutId,
                  isFinalCheck: check === ANALYSIS_RECHECK_LIMIT,
                })
              } catch (error) {
                throw this.toStepError(error)
              }
            },
          )

          if (!shouldRecheck) break

          await step.sleep(`wait-for-analysis-${check}`, ANALYSIS_RECHECK_INTERVAL)
        }

        this.recordSuccessfulRun(ExpireBillingCheckoutJob.ID, runId, event.ts)
      },
    )
  }

  private toStepError(error: unknown): unknown {
    if (error instanceof BadRequestError || error instanceof NotFoundError) {
      return new NonRetriableError(error.message, { cause: error })
    }

    return error
  }
}
