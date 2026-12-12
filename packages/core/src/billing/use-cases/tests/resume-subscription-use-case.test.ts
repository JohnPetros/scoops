import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import {
  BillingCheckoutFaker,
  SubscriptionCancellationFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { SubscriptionResumedEvent } from '#billing/domain/events/subscription-resumed-event.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionChangeLock } from '#billing/interfaces/subscription-change-lock.ts'
import type { SubscriptionCancellationsRepository } from '#billing/interfaces/subscription-cancellations-repository.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { ResumeSubscriptionUseCase } from '#billing/use-cases/resume-subscription-use-case.ts'
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const NOW = new Date('2026-07-10T12:00:00.000Z')
const DUE_DATE = new Date('2026-07-15T00:00:00.000Z')
const ACCESS_ENDS_AT = new Date('2026-07-16T03:00:00.000Z')
const FUTURE_TRIAL_END = new Date('2026-07-12T00:00:00.000Z')
const CANNOT_RESUME = 'Esta assinatura não pode ser mantida agora.'
const removedPaymentIds = ['pay_july', 'pay_august']
const request = { establishmentId: 'establishment-id' }

function scheduledSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return SubscriptionFaker.fake({
    id: 'subscription-id',
    establishmentId: 'establishment-id',
    status: 'cancellation-scheduled',
    cancellationScheduledAt: ACCESS_ENDS_AT,
    trialEndsAt: FUTURE_TRIAL_END,
    currentPeriodStartedAt: new Date('2026-06-15T12:00:00.000Z'),
    currentPeriodEndsAt: DUE_DATE,
    providerSubscriptionId: 'sub_1',
    paymentMethod: { type: 'card', status: 'active', lastFourDigits: '4242' },
    ...overrides,
  })
}

function activeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return scheduledSubscription({
    status: 'active',
    cancellationScheduledAt: undefined,
    ...overrides,
  })
}

const cancellationRow = SubscriptionCancellationFaker.fake({
  id: 'cancellation-id',
  subscriptionId: 'subscription-id',
  establishmentId: 'establishment-id',
  accessEndsAt: ACCESS_ENDS_AT,
  removedProviderPaymentIds: removedPaymentIds,
})

describe('Resume Subscription Use Case', () => {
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
  let useCase: ResumeSubscriptionUseCase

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
    subscriptions.findByEstablishmentId.mockResolvedValue(scheduledSubscription())
    subscriptions.replace.mockResolvedValue(activeSubscription())
    checkouts.findLatestByEstablishmentId.mockResolvedValue(undefined)
    cancellations.findLatestBySubscriptionId.mockResolvedValue(cancellationRow)
    billingProvider.resumeSubscription.mockImplementation(async () => {
      transactionStates.resumeSubscription = isInsideTransaction
    })
    billingProvider.cancelSubscription.mockImplementation(async () => {
      transactionStates.cancelSubscription = isInsideTransaction
      return { removedPaymentIds }
    })
    useCase = new ResumeSubscriptionUseCase(
      database,
      billingProvider,
      datetimeProvider,
      changeLock,
    )
  })

  function expectNothingChanged() {
    expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
    expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
    expect(subscriptions.replace).not.toHaveBeenCalled()
    expect(cancellations.replace).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  }

  describe('resuming a scheduled cancellation', () => {
    it('restores the stored charges, then activates with the history and event', async () => {
      await useCase.execute(request)

      expect(cancellations.findLatestBySubscriptionId).toHaveBeenCalledWith(
        'subscription-id',
      )
      expect(billingProvider.resumeSubscription).toHaveBeenCalledExactlyOnceWith({
        providerSubscriptionId: 'sub_1',
        removedPaymentIds,
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        { status: 'active', cancellationScheduledAt: null },
        { expectedStatus: 'cancellation-scheduled' },
      )
      expect(cancellations.replace).toHaveBeenCalledExactlyOnceWith('cancellation-id', {
        resumedAt: NOW,
      })
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionResumedEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          resumedAt: NOW,
        }),
      )
      expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
    })

    it('calls Asaas outside the transaction and before any write', async () => {
      await useCase.execute(request)

      expect(transactionStates.resumeSubscription).toBe(false)
      expect(billingProvider.resumeSubscription.mock.invocationCallOrder[0]).toBeLessThan(
        subscriptions.replace.mock.invocationCallOrder[0] as number,
      )
    })

    it('answers an active summary without the cancellation', async () => {
      checkouts.findLatestByEstablishmentId.mockResolvedValue(
        BillingCheckoutFaker.fake({ status: 'paid' }),
      )

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({
        status: 'active',
        canCancel: true,
        latestCheckout: { status: 'paid' },
      })
      expect(summary).not.toHaveProperty('cancellation')
      expect(checkouts.findLatestByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
      expect(subscriptions.findByEstablishmentId).toHaveBeenCalledWith('establishment-id')
    })

    it('resumes 1 ms before the access end', async () => {
      datetimeProvider.now.mockReturnValue(new Date(ACCESS_ENDS_AT.getTime() - 1))

      await useCase.execute(request)

      expect(billingProvider.resumeSubscription).toHaveBeenCalledOnce()
      expect(subscriptions.replace).toHaveBeenCalledOnce()
    })

    it('restores no charge and updates no row when there is no history', async () => {
      cancellations.findLatestBySubscriptionId.mockResolvedValue(undefined)

      await useCase.execute(request)

      expect(billingProvider.resumeSubscription).toHaveBeenCalledExactlyOnceWith({
        providerSubscriptionId: 'sub_1',
        removedPaymentIds: [],
      })
      expect(cancellations.replace).not.toHaveBeenCalled()
      expect(events.add).toHaveBeenCalledOnce()
    })
  })

  describe('a repeated request', () => {
    it('answers the current summary of an active shop and changes nothing', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(activeSubscription())

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({ status: 'active' })
      expectNothingChanged()
    })
  })

  describe('a shop that cannot be resumed', () => {
    it('answers not found for a shop without a subscription', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(NotFoundError)
      expect(failure.message).toBe('Assinatura não encontrada.')
      expectNothingChanged()
    })

    it.each([
      ['exactly at the access end', ACCESS_ENDS_AT],
      ['30 minutes after the access end', new Date('2026-07-16T03:30:00.000Z')],
    ])('refuses a cancelled shop %s', async (_, now) => {
      datetimeProvider.now.mockReturnValue(now)

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(CANNOT_RESUME)
      expectNothingChanged()
    })

    it.each([
      'trial',
      'initial-payment-pending',
      'blocked',
      'grace-period',
      'deletion-scheduled',
      'deleted',
    ] as const)('refuses a %s shop', async (status) => {
      subscriptions.findByEstablishmentId.mockResolvedValue(
        activeSubscription({ status, trialEndsAt: ACCESS_ENDS_AT }),
      )

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(CANNOT_RESUME)
      expectNothingChanged()
    })
  })

  describe('failures', () => {
    const failure = new Error('connection lost')

    function expectCancelledAgainAtAsaas() {
      expect(billingProvider.cancelSubscription).toHaveBeenCalledExactlyOnceWith({
        providerSubscriptionId: 'sub_1',
        lastAccessDate: DUE_DATE,
      })
      expect(transactionStates.cancelSubscription).toBe(false)
    }

    it('keeps the cancellation scheduled when Asaas fails', async () => {
      const unavailable = new ServiceUnavailableError()
      billingProvider.resumeSubscription.mockRejectedValue(unavailable)

      await expect(useCase.execute(request)).rejects.toBe(unavailable)

      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(cancellations.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
      expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
    })

    it.each([
      ['updating the subscription', () => subscriptions.replace],
      ['updating the history row', () => cancellations.replace],
      ['writing the event', () => events.add],
    ])('cancels again at Asaas and rethrows when %s fails', async (_, failingStep) => {
      failingStep().mockRejectedValueOnce(failure)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expectCancelledAgainAtAsaas()
    })

    it('rethrows the database error when cancelling again fails too', async () => {
      events.add.mockRejectedValue(failure)
      billingProvider.cancelSubscription.mockRejectedValue(new ServiceUnavailableError())

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(billingProvider.cancelSubscription).toHaveBeenCalledOnce()
    })

    it('still cancels again when the subscription cannot be read again', async () => {
      events.add.mockRejectedValue(failure)
      subscriptions.findByEstablishmentId
        .mockResolvedValueOnce(scheduledSubscription())
        .mockResolvedValueOnce(scheduledSubscription())
        .mockRejectedValueOnce(new Error('db down'))

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expectCancelledAgainAtAsaas()
    })

    it('still cancels again when the subscription is gone on the second read', async () => {
      events.add.mockRejectedValue(failure)
      subscriptions.findByEstablishmentId
        .mockResolvedValueOnce(scheduledSubscription())
        .mockResolvedValueOnce(scheduledSubscription())
        .mockResolvedValueOnce(undefined)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expectCancelledAgainAtAsaas()
    })

    it('keeps the work of another request that resumed first', async () => {
      subscriptions.replace.mockRejectedValue(new ConflictError('conflict'))
      subscriptions.findByEstablishmentId
        .mockResolvedValueOnce(scheduledSubscription())
        .mockResolvedValueOnce(scheduledSubscription())
        .mockResolvedValueOnce(activeSubscription())

      const summary = await useCase.execute(request)

      expect(summary).toMatchObject({ status: 'active' })
      expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it.each([
      ['changed status', () => scheduledSubscription({ status: 'blocked' })],
      ['is gone', () => undefined],
    ])(
      'refuses and cancels again when the subscription %s before the write',
      async (_, read) => {
        subscriptions.findByEstablishmentId
          .mockResolvedValueOnce(scheduledSubscription())
          .mockResolvedValueOnce(read())
          .mockResolvedValueOnce(read())

        const refusal = await useCase.execute(request).catch((error) => error)

        expect(refusal).toBeInstanceOf(ConflictError)
        expect(refusal.message).toBe('Esta assinatura não pode ser mantida agora.')
        expect(subscriptions.replace).not.toHaveBeenCalled()
        expect(events.add).not.toHaveBeenCalled()
        expectCancelledAgainAtAsaas()
      },
    )

    it('does not cancel a resumed subscription when only reading the summary fails', async () => {
      checkouts.findLatestByEstablishmentId.mockRejectedValue(failure)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(events.add).toHaveBeenCalledOnce()
      expect(billingProvider.cancelSubscription).not.toHaveBeenCalled()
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
      expect(billingProvider.resumeSubscription).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('holds the lock of the shop for 2 minutes during the change and then releases it', async () => {
      billingProvider.resumeSubscription.mockImplementation(async () => {
        expect(release).not.toHaveBeenCalled()
        return undefined
      })

      await useCase.execute(request)

      expect(changeLock.acquire).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        120_000,
      )
      expect(billingProvider.resumeSubscription).toHaveBeenCalledOnce()
      expect(release).toHaveBeenCalledOnce()
    })

    it('releases the lock when Asaas fails and keeps that error', async () => {
      const failure = new ServiceUnavailableError('Asaas indisponível.')
      billingProvider.resumeSubscription.mockRejectedValue(failure)
      release.mockRejectedValue(new Error('release failed'))

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(release).toHaveBeenCalledOnce()
    })

    it('still answers when the lock cannot be released', async () => {
      release.mockRejectedValue(new Error('release failed'))

      await expect(useCase.execute(request)).resolves.toMatchObject({
        status: 'active',
      })
    })
  })
})
