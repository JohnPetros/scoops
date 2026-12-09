import { Inject, Injectable } from '@nestjs/common'
import { BillingProviderEventReceivedEvent } from '@scoops/core/billing/domain/events'
import type { BillingDatabase, BillingProvider } from '@scoops/core/billing/interfaces'
import { ApplyBillingProviderEventUseCase } from '@scoops/core/billing/use-cases'
import { BadRequestError, NotFoundError } from '@scoops/core/shared/domain/errors'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'
import { billingProviderEventReceivedEventSchema } from '@scoops/validation'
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

export const billingProviderEventReceivedEvent = eventType(
  BillingProviderEventReceivedEvent._NAME,
  { schema: billingProviderEventReceivedEventSchema },
)

@Injectable()
export class ApplyBillingProviderEventJob extends InngestJob {
  static readonly ID = 'billing/apply-provider-event'

  readonly function: InngestFunction.Like

  private readonly useCase: ApplyBillingProviderEventUseCase

  constructor(
    @Inject(InngestClient) inngest: InngestClient,
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
    @Inject(TELEMETRY) telemetry: TelemetryProvider,
  ) {
    super(inngest, telemetry)
    this.useCase = new ApplyBillingProviderEventUseCase(
      database,
      billingProvider,
      datetimeProvider,
    )
    this.function = this.inngest.createFunction(
      {
        id: ApplyBillingProviderEventJob.ID,
        onFailure: ({ event, error }) =>
          this.recordTerminalFailure(
            ApplyBillingProviderEventJob.ID,
            event.data.run_id,
            event.data.event.ts,
            error,
          ),
        concurrency: BILLING_CHECKOUT_CONCURRENCY,
        triggers: [billingProviderEventReceivedEvent],
      },
      async ({ event, step, runId }) => {
        await step.run('apply-provider-event', async () => {
          try {
            await this.useCase.execute(event.data)
          } catch (error) {
            throw this.toStepError(error)
          }
        })
        this.recordSuccessfulRun(ApplyBillingProviderEventJob.ID, runId, event.ts)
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
