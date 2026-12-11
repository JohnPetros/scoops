import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import {
  BillingCheckoutFaker,
  SubscriptionCancellationFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { SubscriptionCancellationScheduledEvent } from '#billing/domain/events/subscription-cancellation-scheduled-event.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionChangeLock } from '#billing/interfaces/subscription-change-lock.ts'
import type { SubscriptionCancellationsRepository } from '#billing/interfaces/subscription-cancellations-repository.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { CancelSubscriptionUseCase } from '#billing/use-cases/cancel-subscription-use-case.ts'
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const NOW = new Date('2026-07-02T12:00:00.000Z')
const DUE_DATE = new Date('2026-07-15T00:00:00.000Z')
const DUE_DATE_BEGINS_AT = new Date('2026-07-15T03:00:00.000Z')
const ACCESS_ENDS_AT = new Date('2026-07-16T03:00:00.000Z')
const CANNOT_CANCEL = 'Esta assinatura não pode ser cancelada agora.'
const removedPaymentIds = ['pay_july', 'pay_august']
const request = {
  establishmentId: 'establishment-id',
  userId: 'manager-id',
  userName: 'Carlo Mendes',
  reason: 'other-system' as const,
}

function activeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return SubscriptionFaker.fake({
    id: 'subscription-id',
    establishmentId: 'establishment-id',
    status: 'active',
    currentPeriodStartedAt: new Date('2026-06-15T12:00:00.000Z'),
    currentPeriodEndsAt: DUE_DATE,
    providerSubscriptionId: 'sub_1',
    paymentMethod: { type: 'card', status: 'active', lastFourDigits: '4242' },
    ...overrides,
  })
}

function scheduledSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return activeSubscription({
    status: 'cancellation-scheduled',
    cancellationScheduledAt: ACCESS_ENDS_AT,
    ...overrides,
  })
}

const cancellationRow = SubscriptionCancellationFaker.fake({
  subscriptionId: 'subscription-id',
  establishmentId: 'establishment-id',
  requestedByUserId: 'manager-id',
  requestedByName: 'Carlo Mendes',
  requestedAt: NOW,
  accessEndsAt: ACCESS_ENDS_AT,
  removedProviderPaymentIds: removedPaymentIds,
})
const cancellationSummary = {
  requestedAt: NOW,
  requestedByName: 'Carlo Mendes',
  accessEndsAt: ACCESS_ENDS_AT,
}

describe('Cancel Subscription Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let cancellations: MockProxy<SubscriptionCancellationsRepository>
  let checkouts: MockProxy<BillingCheckoutsRepository>
  let events: MockProxy<Pick<EventsRepository, 'add'>>
  let billingProvider: MockProxy<BillingProvider>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let changeLock: MockProxy<SubscriptionChangeLock>
  let release: ReturnType<typeof vi.fn<() => Promise<void>>>
  let isInsideTransaction: boolean
  let transactionStates: Record<string, boolean>
  let useCase: CancelSubscriptionUseCase

  beforeEach(() => {
    database = mock<BillingDatabase>()
    subscriptions = mock<SubscriptionsRepository>()
    cancellations = mock<SubscriptionCancellationsRepository>()
    checkouts = mock<BillingCheckoutsRepository>()
    events = mock<Pick<EventsRepository, 'add'>>()
    billingProvider = mock<BillingProvider>()
    datetimeProvider = mock<DatetimeProvider>()
    changeLock = mock<SubscriptionChangeLock>()
    release = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
    changeLock.acquire.mockResolvedValue({ release })
    const repositories = mock<BillingDatabaseRepositories>({
      subscriptionsRepository: subscriptions,
      subscriptionCancellationsRepository: cancellations,
      billingCheckoutsRepository: checkouts,
      eventsRepository: events,
    })
    isInsideTransaction = false
    transactionStates = {}
    database.run.mockImplementation(async (operation) => {
      isInsideTransaction = true
      try {
        return await operation(repositories)
      } finally {
        isInsideTransaction = false
      }
    })
    datetimeProvider.now.mockReturnValue(NOW)
    subscriptions.findByEstablishmentId.mockResolvedValue(activeSubscription())
    subscriptions.replace.mockResolvedValue(scheduledSubscription())
    checkouts.findLatestByEstablishmentId.mockResolvedValue(undefined)
    cancellations.findLatestBySubscriptionId.mockResolvedValue(cancellationRow)
    billingProvider.cancelSubscription.mockImplementation(async () => {
      transactionStates.cancelSubscription = isInsideTransaction
      return { removedPaymentIds }
    })
    billingProvider.resumeSubscription.mockImplementation(async () => {
      transactionStates.resumeSubscription = isInsideTransaction
    })
    useCase = new CancelSubscriptionUseCase(
      database,
      billingProvider,
      datetimeProvider,
      changeLock,
    )
  })

  function expectNothingChanged() {
    expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
    expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
    expect(subscriptions.replace).not.toHaveBeenCalled()
    expect(cancellations.add).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  }

  describe('Automatic Pix authorization', () => {
    const scheduleChanges = {
      status: 'cancellation-scheduled',
      cancellationScheduledAt: ACCESS_ENDS_AT,
    }
    const pixSubscription = (status: 'pending' | 'active' | 'failed') =>
      activeSubscription({ paymentMethod: { type: 'automatic-pix', status } })

    it.each(['pending', 'active'] as const)(
      'marks a %s authorization cancelled in the same write, without reading it',
      async (status) => {
        subscriptions.findByEstablishmentId.mockResolvedValue(pixSubscription(status))

        await useCase.execute(request)

        expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
          'establishment-id',
          {
            ...scheduleChanges,
            paymentMethod: { type: 'automatic-pix', status: 'cancelled' },
          },
          { expectedStatus: 'active' },
        )
        expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
      },
    )

    it.each([
      ['with a refused authorization', pixSubscription('failed')],
      ['paid by card', activeSubscription()],
      [
        'without a stored payment method',
        activeSubscription({ paymentMethod: undefined }),
      ],
    ])('keeps the payment method of a subscription %s', async (_, subscription) => {
      subscriptions.findByEstablishmentId.mockResolvedValue(subscription)

      await useCase.execute(request)

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        scheduleChanges,
        { expectedStatus: 'active' },
      )
    })
  })

  describe('scheduling a cancellation', () => {
    it('asks Asaas, then schedules the access end with its history and event', async () => {
      await useCase.execute(request)

      expect(billingProvider.cancelSubscription).toHaveBeenCalledExactlyOnceWith({
        providerSubscriptionId: 'sub_1',
        lastAccessDate: DUE_DATE,
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        {
          status: 'cancellation-scheduled',
          cancellationScheduledAt: ACCESS_ENDS_AT,
        },
        { expectedStatus: 'active' },
      )
      expect(cancellations.add).toHaveBeenCalledExactlyOnceWith({
        subscriptionId: 'subscription-id',
        establishmentId: 'establishment-id',
        requestedByUserId: 'manager-id',
        requestedByName: 'Carlo Mendes',
        reason: 'other-system',
        requestedAt: NOW,
        accessEndsAt: ACCESS_ENDS_AT,
        removedProviderPaymentIds: removedPaymentIds,
      })
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionCancellationScheduledEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          cancellationScheduledAt: ACCESS_ENDS_AT,
        }),
      )
      expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
    })

    it('calls Asaas outside the transaction and before any write', async () => {
      await useCase.execute(request)

      expect(transactionStates.cancelSubscription).toBe(false)
      expect(billingProvider.cancelSubscription.mock.invocationCallOrder[0]).toBeLessThan(
        subscriptions.replace.mock.invocationCallOrder[0] as number,
      )
    })

    it('answers the summary of the scheduled subscription', async () => {
      const checkout = BillingCheckoutFaker.fake({
        status: 'paid',
        expiresAt: new Date('2026-06-15T13:00:00.000Z'),
      })
      checkouts.findLatestByEstablishmentId.mockResolvedValue(checkout)

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({
        status: 'cancellation-scheduled',
        canCancel: false,
        currentPeriodEndsAt: DUE_DATE,
        latestCheckout: { status: 'paid', paymentMethod: 'card' },
      })
      expect(summary.cancellation).toStrictEqual(cancellationSummary)
      expect(checkouts.findLatestByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
      expect(cancellations.findLatestBySubscriptionId).toHaveBeenCalledExactlyOnceWith(
        'subscription-id',
      )
      expect(subscriptions.findByEstablishmentId).toHaveBeenCalledWith('establishment-id')
    })

    it('records a cancellation without a reason', async () => {
      await useCase.execute({
        establishmentId: 'establishment-id',
        userId: 'manager-id',
        userName: 'Carlo Mendes',
      })

      expect(cancellations.add).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ reason: undefined }),
      )
    })

    it('accepts the last millisecond before the due date begins in São Paulo', async () => {
      datetimeProvider.now.mockReturnValue(new Date(DUE_DATE_BEGINS_AT.getTime() - 1))

      await useCase.execute(request)

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        expect.objectContaining({ cancellationScheduledAt: ACCESS_ENDS_AT }),
        { expectedStatus: 'active' },
      )
    })

    it('ends the access in the next month when the due date is the last day', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(
        activeSubscription({
          currentPeriodEndsAt: new Date('2026-07-31T00:00:00.000Z'),
        }),
      )

      await useCase.execute(request)

      expect(cancellations.add).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          accessEndsAt: new Date('2026-08-01T03:00:00.000Z'),
        }),
      )
    })
  })

  describe('a shop that cannot cancel', () => {
    it('answers not found for a shop without a subscription', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(NotFoundError)
      expect(failure.message).toBe('Assinatura não encontrada.')
      expectNothingChanged()
    })

    it.each([
      ['has no period end', activeSubscription({ currentPeriodEndsAt: undefined })],
      [
        'has no Asaas subscription',
        activeSubscription({ providerSubscriptionId: undefined }),
      ],
      ['is in trial', activeSubscription({ status: 'trial', trialEndsAt: DUE_DATE })],
      [
        'is waiting for the first payment',
        activeSubscription({ status: 'initial-payment-pending' }),
      ],
      ['is blocked', activeSubscription({ status: 'blocked' })],
      ['is in grace period', activeSubscription({ status: 'grace-period' })],
      ['is scheduled for deletion', activeSubscription({ status: 'deletion-scheduled' })],
      ['is deleted', activeSubscription({ status: 'deleted' })],
    ])('refuses a shop that %s', async (_, subscription) => {
      subscriptions.findByEstablishmentId.mockResolvedValue(subscription)

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(CANNOT_CANCEL)
      expectNothingChanged()
    })

    it.each([
      ['an active shop once its due date begins', DUE_DATE_BEGINS_AT, activeSubscription],
      ['a cancelled shop at its access end', ACCESS_ENDS_AT, scheduledSubscription],
    ])('refuses %s', async (_, now, subscription) => {
      datetimeProvider.now.mockReturnValue(now)
      subscriptions.findByEstablishmentId.mockResolvedValue(subscription())

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(CANNOT_CANCEL)
      expectNothingChanged()
    })
  })

  describe('a repeated request', () => {
    it.each([
      ['days before the access end', NOW],
      ['1 ms before the access end', new Date(ACCESS_ENDS_AT.getTime() - 1)],
    ])('answers the current summary %s and changes nothing', async (_, now) => {
      datetimeProvider.now.mockReturnValue(now)
      subscriptions.findByEstablishmentId.mockResolvedValue(scheduledSubscription())

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({ status: 'cancellation-scheduled' })
      expect(summary.cancellation).toStrictEqual(cancellationSummary)
      expectNothingChanged()
    })
  })

  describe('failures', () => {
    const failure = new Error('connection lost')

    function givenReads(...reads: (Subscription | undefined)[]) {
      for (const read of reads) {
        subscriptions.findByEstablishmentId.mockResolvedValueOnce(read)
      }
    }

    function expectUndoneAtAsaas() {
      expect(billingProvider.resumeSubscription).toHaveBeenCalledExactlyOnceWith({
        providerSubscriptionId: 'sub_1',
        removedPaymentIds,
      })
      expect(transactionStates.resumeSubscription).toBe(false)
    }

    it('changes nothing when Asaas fails', async () => {
      const unavailable = new ServiceUnavailableError()
      billingProvider.cancelSubscription.mockRejectedValue(unavailable)

      await expect(useCase.execute(request)).rejects.toBe(unavailable)

      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(cancellations.add).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
      expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
    })

    it.each([
      ['updating the subscription', () => subscriptions.replace],
      ['adding the history row', () => cancellations.add],
      ['writing the event', () => events.add],
    ])(
      'undoes the cancellation at Asaas and rethrows when %s fails',
      async (_, failingStep) => {
        failingStep().mockRejectedValueOnce(failure)

        await expect(useCase.execute(request)).rejects.toBe(failure)

        expectUndoneAtAsaas()
      },
    )

    it('rethrows the database error when the undo at Asaas fails too', async () => {
      events.add.mockRejectedValue(failure)
      billingProvider.resumeSubscription.mockRejectedValue(new ServiceUnavailableError())

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(billingProvider.resumeSubscription).toHaveBeenCalledOnce()
    })

    it('still undoes at Asaas when the subscription cannot be read again', async () => {
      events.add.mockRejectedValue(failure)
      givenReads(activeSubscription(), activeSubscription())
      subscriptions.findByEstablishmentId.mockRejectedValueOnce(new Error('db down'))

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expectUndoneAtAsaas()
    })

    it('still undoes at Asaas when the subscription is gone on the second read', async () => {
      events.add.mockRejectedValue(failure)
      givenReads(activeSubscription(), activeSubscription(), undefined)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expectUndoneAtAsaas()
    })

    it('keeps the work of another request that cancelled first', async () => {
      subscriptions.replace.mockRejectedValue(new ConflictError('conflict'))
      givenReads(activeSubscription(), activeSubscription(), scheduledSubscription())

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({ status: 'cancellation-scheduled' })
      expect(summary.cancellation).toStrictEqual(cancellationSummary)
      expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
      expect(cancellations.add).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('writes nothing when the transaction finds the cancellation already made', async () => {
      givenReads(activeSubscription(), scheduledSubscription(), scheduledSubscription())

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({ status: 'cancellation-scheduled' })
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(cancellations.add).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
      expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
    })

    it.each([
      ['no longer active', activeSubscription({ status: 'blocked' })],
      ['gone', undefined],
    ])(
      'writes nothing and undoes at Asaas when the subscription is %s in the transaction',
      async (_, current) => {
        givenReads(activeSubscription(), current, current)

        const conflict = await useCase.execute(request).catch((error) => error)

        expect(conflict).toBeInstanceOf(ConflictError)
        expect(conflict.message).toBe(CANNOT_CANCEL)
        expect(subscriptions.replace).not.toHaveBeenCalled()
        expectUndoneAtAsaas()
      },
    )

    it('does not undo a stored cancellation when only reading the summary fails', async () => {
      checkouts.findLatestByEstablishmentId.mockRejectedValue(failure)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(events.add).toHaveBeenCalledOnce()
      expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
    })
  })

  describe('one change at a time', () => {
    const IN_PROGRESS =
      'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'

    it('refuses without reading or changing anything while another change runs', async () => {
      changeLock.acquire.mockResolvedValue(undefined)

      await expect(useCase.execute(request)).rejects.toStrictEqual(
        new ConflictError(IN_PROGRESS),
      )

      expect(database.run).not.toHaveBeenCalled()
      expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('holds the lock of the shop for 2 minutes during the change and then releases it', async () => {
      billingProvider.cancelSubscription.mockImplementation(async () => {
        expect(release).not.toHaveBeenCalled()
        return { removedPaymentIds }
      })

      await useCase.execute(request)

      expect(changeLock.acquire).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        120_000,
      )
      expect(billingProvider.cancelSubscription).toHaveBeenCalledOnce()
      expect(release).toHaveBeenCalledOnce()
    })

    it('releases the lock when Asaas fails and keeps that error', async () => {
      const failure = new ServiceUnavailableError('Asaas indisponível.')
      billingProvider.cancelSubscription.mockRejectedValue(failure)
      release.mockRejectedValue(new Error('release failed'))

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(release).toHaveBeenCalledOnce()
    })

    it('still answers when the lock cannot be released', async () => {
      release.mockRejectedValue(new Error('release failed'))

      await expect(useCase.execute(request)).resolves.toMatchObject({
        status: 'cancellation-scheduled',
      })
    })
  })
})
