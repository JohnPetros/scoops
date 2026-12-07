import { Inject, Injectable } from '@nestjs/common'
import type {
  BillingDatabase,
  TrialEmailHashProvider,
} from '@scoops/core/billing/interfaces'
import { StartTrialUseCase } from '@scoops/core/billing/use-cases'
import { EstablishmentActivatedEvent } from '@scoops/core/identity/domain/events'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'
import { establishmentActivatedEventSchema } from '@scoops/validation'
import { eventType, type InngestFunction } from 'inngest'

import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { InngestClient } from '@/shared/messaging/inngest/inngest-client'
import { InngestJob } from '@/shared/messaging/inngest/inngest-job'
import { TELEMETRY } from '@/shared/provision/telemetry/sentry-telemetry-provider'

export const establishmentActivatedEvent = eventType(EstablishmentActivatedEvent._NAME, {
  schema: establishmentActivatedEventSchema,
})

@Injectable()
export class StartTrialJob extends InngestJob {
  static readonly ID = 'billing/start-trial'

  readonly function: InngestFunction.Like

  private readonly useCase: StartTrialUseCase

  constructor(
    @Inject(InngestClient) inngest: InngestClient,
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.trialEmailHash)
    trialEmailHashProvider: TrialEmailHashProvider,
    @Inject(TELEMETRY) telemetry: TelemetryProvider,
  ) {
    super(inngest, telemetry)
    this.useCase = new StartTrialUseCase(database, trialEmailHashProvider)
    this.function = this.inngest.createFunction(
      {
        id: StartTrialJob.ID,
        onFailure: ({ event, error }) =>
          this.recordTerminalFailure(
            StartTrialJob.ID,
            event.data.run_id,
            event.data.event.ts,
            error,
          ),
        concurrency: { limit: 1, key: 'event.data.establishmentId' },
        triggers: [establishmentActivatedEvent],
      },
      async ({ event, step, runId }) => {
        const result = await step.run('start-trial', () =>
          this.useCase.execute({
            establishmentId: event.data.establishmentId,
            email: event.data.firstManagerEmail,
            startedAt: new Date(event.data.activatedAt),
          }),
        )
        this.recordSuccessfulRun(StartTrialJob.ID, runId, event.ts)
        return result
      },
    )
  }
}
