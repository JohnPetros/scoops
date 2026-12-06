import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { TrialStartedEvent } from '#billing/domain/events/trial-started-event.ts'
import { BillingPlanCode } from '#billing/domain/structures/billing-plan.ts'
import type { StartTrialRequest } from '#billing/domain/structures/start-trial-request.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { TrialEmailHashProvider } from '#billing/interfaces/trial-email-hash-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Trial = {
  establishmentId: string
  emailHash: string
  startedAt: Date
  endsAt: Date
}

const TRIAL_DURATION_IN_MILLISECONDS = 14 * 24 * 60 * 60 * 1000

export class StartTrialUseCase implements UseCase<StartTrialRequest, Subscription> {
  constructor(
    private readonly database: BillingDatabase,
    private readonly trialEmailHashProvider: TrialEmailHashProvider,
  ) {}

  async execute(request: StartTrialRequest): Promise<Subscription> {
    const { startedAt } = request
    const endsAt = new Date(startedAt.getTime() + TRIAL_DURATION_IN_MILLISECONDS)

    return this.database.run(async (repositories) => {
      const { establishmentId } = request
      const emailHash = this.hashEmail(request.email)
      const subscription =
        await repositories.subscriptionsRepository.findByEstablishmentId(establishmentId)
      if (subscription) return subscription

      const eligibility =
        await repositories.trialEligibilitiesRepository.findByEmailHash(emailHash)
      if (eligibility) return this.addBlockedSubscription(repositories, establishmentId)

      const trial = { establishmentId, emailHash, startedAt, endsAt }
      return this.startTrial(repositories, trial)
    })
  }

  private hashEmail(email: string): string {
    return this.trialEmailHashProvider.hash(email.trim().toLowerCase())
  }

  private addBlockedSubscription(
    { subscriptionsRepository }: BillingDatabaseRepositories,
    establishmentId: string,
  ): Promise<Subscription> {
    return subscriptionsRepository.add({
      establishmentId,
      planCode: BillingPlanCode.Complete,
      status: SubscriptionStatus.Blocked,
    })
  }

  private async startTrial(
    repositories: BillingDatabaseRepositories,
    { establishmentId, emailHash, startedAt, endsAt }: Trial,
  ): Promise<Subscription> {
    await repositories.trialEligibilitiesRepository.add({
      emailHash,
      establishmentId,
      startedAt,
      endsAt,
    })
    const subscription = await repositories.subscriptionsRepository.add({
      establishmentId,
      planCode: BillingPlanCode.Complete,
      status: SubscriptionStatus.Trial,
      trialStartedAt: startedAt,
      trialEndsAt: endsAt,
    })
    await repositories.eventsRepository.add(
      new TrialStartedEvent({
        establishmentId,
        trialStartedAt: startedAt,
        trialEndsAt: endsAt,
      }),
    )

    return subscription
  }
}
