import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { SubscriptionCancellation } from '#billing/domain/entities/subscription-cancellation.ts'
import { SubscriptionResumedEvent } from '#billing/domain/events/subscription-resumed-event.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import { SubscriptionSummaryStrategy } from '#billing/domain/strategies/subscription-summary-strategy.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type { SubscriptionSummary } from '#billing/domain/structures/subscription-summary.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionChangeLock } from '#billing/interfaces/subscription-change-lock.ts'
import { ConflictError, NotFoundError } from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
}

const CANNOT_RESUME_MESSAGE = 'Esta assinatura não pode ser mantida agora.'
const CHANGE_IN_PROGRESS_MESSAGE =
  'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'
const CHANGE_LOCK_DURATION_IN_MILLISECONDS = 2 * 60 * 1000

export class ResumeSubscriptionUseCase implements UseCase<Request, SubscriptionSummary> {
  private readonly billingAccess = new BillingAccessStrategy()
  private readonly subscriptionSummary = new SubscriptionSummaryStrategy()

  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
    private readonly datetimeProvider: DatetimeProvider,
    private readonly subscriptionChangeLock: SubscriptionChangeLock,
  ) {}

  async execute({ establishmentId }: Request): Promise<SubscriptionSummary> {
    const lock = await this.subscriptionChangeLock.acquire(
      establishmentId,
      CHANGE_LOCK_DURATION_IN_MILLISECONDS,
    )

    if (!lock) throw new ConflictError(CHANGE_IN_PROGRESS_MESSAGE)

    try {
      return await this.resumeScheduled(establishmentId)
    } finally {
      // A lock that cannot be released expires by itself.
      await lock.release().catch(() => undefined)
    }
  }

  private async resumeScheduled(establishmentId: string): Promise<SubscriptionSummary> {
    const now = this.datetimeProvider.now()
    const subscription = await this.findSubscription(establishmentId)

    if (!subscription) throw new NotFoundError('Assinatura não encontrada.')

    const { status } = this.billingAccess.execute({ subscription, now })

    if (status === SubscriptionStatus.Active) return this.summarize(subscription, now)
    if (status !== SubscriptionStatus.CancellationScheduled) {
      throw new ConflictError(CANNOT_RESUME_MESSAGE)
    }

    const cancellation = await this.restoreAtProvider(subscription)
    const resumed = await this.resumeOrUndo(subscription, cancellation, now)

    return this.summarize(resumed, now)
  }

  private findSubscription(establishmentId: string): Promise<Subscription | undefined> {
    return this.database.run(({ subscriptionsRepository }) =>
      subscriptionsRepository.findByEstablishmentId(establishmentId),
    )
  }

  private async restoreAtProvider(
    subscription: Subscription,
  ): Promise<SubscriptionCancellation | undefined> {
    const cancellation = await this.database.run(
      ({ subscriptionCancellationsRepository }) =>
        subscriptionCancellationsRepository.findLatestBySubscriptionId(subscription.id),
    )
    await this.billingProvider.resumeSubscription({
      providerSubscriptionId: subscription.providerSubscriptionId as string,
      removedPaymentIds: cancellation?.removedProviderPaymentIds ?? [],
    })

    return cancellation
  }

  private async resumeOrUndo(
    subscription: Subscription,
    cancellation: SubscriptionCancellation | undefined,
    now: Date,
  ): Promise<Subscription> {
    try {
      return await this.database.run((repositories) =>
        this.resume(repositories, subscription, cancellation, now),
      )
    } catch (error) {
      const current = await this.findSubscription(subscription.establishmentId).catch(
        () => undefined,
      )

      if (current?.status === SubscriptionStatus.Active) return current

      await this.billingProvider
        .cancelSubscription({
          providerSubscriptionId: subscription.providerSubscriptionId as string,
          lastAccessDate: subscription.currentPeriodEndsAt as Date,
        })
        .catch(() => undefined)

      throw error
    }
  }

  private async resume(
    {
      subscriptionsRepository,
      subscriptionCancellationsRepository,
      eventsRepository,
    }: BillingDatabaseRepositories,
    { establishmentId }: Subscription,
    cancellation: SubscriptionCancellation | undefined,
    now: Date,
  ): Promise<Subscription> {
    const current = await subscriptionsRepository.findByEstablishmentId(establishmentId)

    if (current?.status !== SubscriptionStatus.CancellationScheduled) {
      throw new ConflictError(CANNOT_RESUME_MESSAGE)
    }

    const subscription = await subscriptionsRepository.replace(
      establishmentId,
      { status: SubscriptionStatus.Active, cancellationScheduledAt: null },
      { expectedStatus: SubscriptionStatus.CancellationScheduled },
    )

    if (cancellation) {
      await subscriptionCancellationsRepository.replace(cancellation.id, {
        resumedAt: now,
      })
    }

    await eventsRepository.add(
      new SubscriptionResumedEvent({
        subscriptionId: subscription.id,
        establishmentId,
        resumedAt: now,
      }),
    )

    return subscription
  }

  private summarize(subscription: Subscription, now: Date): Promise<SubscriptionSummary> {
    return this.database.run(
      async ({ billingCheckoutsRepository, subscriptionCancellationsRepository }) =>
        this.subscriptionSummary.execute({
          subscription,
          latestCheckout: await billingCheckoutsRepository.findLatestByEstablishmentId(
            subscription.establishmentId,
          ),
          latestCancellation:
            await subscriptionCancellationsRepository.findLatestBySubscriptionId(
              subscription.id,
            ),
          now,
        }),
    )
  }
}
