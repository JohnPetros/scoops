import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { SubscriptionCancellationScheduledEvent } from '#billing/domain/events/subscription-cancellation-scheduled-event.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import { SubscriptionCancellationStrategy } from '#billing/domain/strategies/subscription-cancellation-strategy.ts'
import { SubscriptionSummaryStrategy } from '#billing/domain/strategies/subscription-summary-strategy.ts'
import { PaymentMethodStatus } from '#billing/domain/structures/payment-method-status.ts'
import { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import type { SubscriptionCancellationReason } from '#billing/domain/structures/subscription-cancellation-reason.ts'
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
  userId: string
  userName: string
  reason?: SubscriptionCancellationReason
}

type Terms = {
  providerSubscriptionId: string
  lastAccessDate: Date
  accessEndsAt: Date
}

type Cancellation = Terms & {
  removedPaymentIds: string[]
  requestedAt: Date
}

const CANNOT_CANCEL_MESSAGE = 'Esta assinatura não pode ser cancelada agora.'
const CHANGE_IN_PROGRESS_MESSAGE =
  'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'
const CHANGE_LOCK_DURATION_IN_MILLISECONDS = 2 * 60 * 1000

export class CancelSubscriptionUseCase implements UseCase<Request, SubscriptionSummary> {
  private readonly billingAccess = new BillingAccessStrategy()
  private readonly subscriptionCancellation = new SubscriptionCancellationStrategy()
  private readonly subscriptionSummary = new SubscriptionSummaryStrategy()

  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
    private readonly datetimeProvider: DatetimeProvider,
    private readonly subscriptionChangeLock: SubscriptionChangeLock,
  ) {}

  async execute(request: Request): Promise<SubscriptionSummary> {
    const lock = await this.subscriptionChangeLock.acquire(
      request.establishmentId,
      CHANGE_LOCK_DURATION_IN_MILLISECONDS,
    )

    if (!lock) throw new ConflictError(CHANGE_IN_PROGRESS_MESSAGE)

    try {
      return await this.cancel(request)
    } finally {
      // A lock that cannot be released expires by itself.
      await lock.release().catch(() => undefined)
    }
  }

  private async cancel(request: Request): Promise<SubscriptionSummary> {
    const now = this.datetimeProvider.now()
    const subscription = await this.findSubscription(request.establishmentId)

    if (!subscription) throw new NotFoundError('Assinatura não encontrada.')
    if (this.isAlreadyScheduled(subscription, now)) {
      return this.summarize(subscription, now)
    }

    const terms = this.getTerms(subscription, now)
    const { removedPaymentIds } = await this.billingProvider.cancelSubscription({
      providerSubscriptionId: terms.providerSubscriptionId,
      lastAccessDate: terms.lastAccessDate,
    })
    const scheduled = await this.scheduleOrUndo(request, {
      ...terms,
      removedPaymentIds,
      requestedAt: now,
    })

    return this.summarize(scheduled, now)
  }

  private findSubscription(establishmentId: string): Promise<Subscription | undefined> {
    return this.database.run(({ subscriptionsRepository }) =>
      subscriptionsRepository.findByEstablishmentId(establishmentId),
    )
  }

  private isAlreadyScheduled(subscription: Subscription, now: Date): boolean {
    const { status } = this.billingAccess.execute({ subscription, now })

    return status === SubscriptionStatus.CancellationScheduled
  }

  private getTerms(subscription: Subscription, now: Date): Terms {
    const { canCancel, accessEndsAt } = this.subscriptionCancellation.execute({
      subscription,
      now,
    })

    if (!canCancel) throw new ConflictError(CANNOT_CANCEL_MESSAGE)

    return {
      providerSubscriptionId: subscription.providerSubscriptionId as string,
      lastAccessDate: subscription.currentPeriodEndsAt as Date,
      accessEndsAt: accessEndsAt as Date,
    }
  }

  private async scheduleOrUndo(
    request: Request,
    cancellation: Cancellation,
  ): Promise<Subscription> {
    try {
      return await this.database.run((repositories) =>
        this.schedule(repositories, request, cancellation),
      )
    } catch (error) {
      const current = await this.findSubscription(request.establishmentId).catch(
        () => undefined,
      )

      if (current?.status === SubscriptionStatus.CancellationScheduled) return current

      await this.billingProvider
        .resumeSubscription({
          providerSubscriptionId: cancellation.providerSubscriptionId,
          removedPaymentIds: cancellation.removedPaymentIds,
        })
        .catch(() => undefined)

      throw error
    }
  }

  private async schedule(
    {
      subscriptionsRepository,
      subscriptionCancellationsRepository,
      eventsRepository,
    }: BillingDatabaseRepositories,
    { establishmentId, userId, userName, reason }: Request,
    { accessEndsAt, removedPaymentIds, requestedAt }: Cancellation,
  ): Promise<Subscription> {
    const current = await subscriptionsRepository.findByEstablishmentId(establishmentId)

    if (current?.status !== SubscriptionStatus.Active) {
      throw new ConflictError(CANNOT_CANCEL_MESSAGE)
    }

    const subscription = await subscriptionsRepository.replace(
      establishmentId,
      {
        status: SubscriptionStatus.CancellationScheduled,
        cancellationScheduledAt: accessEndsAt,
        ...this.cancelPixAuthorization(current),
      },
      { expectedStatus: SubscriptionStatus.Active },
    )
    await subscriptionCancellationsRepository.add({
      subscriptionId: subscription.id,
      establishmentId,
      requestedByUserId: userId,
      requestedByName: userName,
      reason,
      requestedAt,
      accessEndsAt,
      removedProviderPaymentIds: removedPaymentIds,
    })
    await eventsRepository.add(
      new SubscriptionCancellationScheduledEvent({
        subscriptionId: subscription.id,
        establishmentId,
        cancellationScheduledAt: accessEndsAt,
      }),
    )

    return subscription
  }

  // Asaas cancels the Pix authorization together with the renewal. A read right
  // after may not say so yet, so it is marked here without one.
  private cancelPixAuthorization({
    paymentMethod,
  }: Subscription): Pick<Subscription, 'paymentMethod'> | undefined {
    if (paymentMethod?.type !== PaymentMethodType.AutomaticPix) return undefined
    if (paymentMethod.status === PaymentMethodStatus.Failed) return undefined

    return {
      paymentMethod: { ...paymentMethod, status: PaymentMethodStatus.Cancelled },
    }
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
