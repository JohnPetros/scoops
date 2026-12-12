import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import {
  BillingCheckoutFaker,
  SubscriptionCancellationFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type { SubscriptionCancellationsRepository } from '#billing/interfaces/subscription-cancellations-repository.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { GetSubscriptionSummaryUseCase } from '#billing/use-cases/get-subscription-summary-use-case.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'

const NOW = new Date('2026-06-15T12:00:00.000Z')
const TRIAL_STARTED_AT = new Date('2026-06-01T12:00:00.000Z')
const plan = {
  planCode: 'scoops-complete',
  planName: 'Scoops Completo',
  monthlyPrice: 99.9,
}
const DUE_DATE = new Date('2026-07-15T00:00:00.000Z')
const DUE_DATE_BEGINS_AT = new Date('2026-07-15T03:00:00.000Z')
const ACCESS_ENDS_AT = new Date('2026-07-16T03:00:00.000Z')
const REQUESTED_AT = new Date('2026-07-02T12:00:00.000Z')
const cancellationRow = SubscriptionCancellationFaker.fake({
  subscriptionId: 'subscription-id',
  requestedByName: 'Carlo Mendes',
  requestedAt: REQUESTED_AT,
  accessEndsAt: ACCESS_ENDS_AT,
  reason: 'other-system',
})
const cancellation = {
  requestedAt: REQUESTED_AT,
  requestedByName: 'Carlo Mendes',
  accessEndsAt: ACCESS_ENDS_AT,
}

describe('Get Subscription Summary Use Case', () => {
  let subscriptions: MockProxy<SubscriptionsRepository>
  let checkouts: MockProxy<BillingCheckoutsRepository>
  let cancellations: MockProxy<SubscriptionCancellationsRepository>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let useCase: GetSubscriptionSummaryUseCase

  beforeEach(() => {
    subscriptions = mock<SubscriptionsRepository>()
    checkouts = mock<BillingCheckoutsRepository>()
    cancellations = mock<SubscriptionCancellationsRepository>()
    datetimeProvider = mock<DatetimeProvider>()
    datetimeProvider.now.mockReturnValue(NOW)
    checkouts.findLatestByEstablishmentId.mockResolvedValue(undefined)
    useCase = new GetSubscriptionSummaryUseCase(
      subscriptions,
      checkouts,
      cancellations,
      datetimeProvider,
    )
  })

  it('summarizes a shop without a subscription as pending', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({
      ...plan,
      status: 'pending',
      trialUsedByEmail: false,
      canCancel: false,
    })
    expect(cancellations.findLatestBySubscriptionId).not.toHaveBeenCalled()
    expect(subscriptions.findByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
      'establishment-id',
    )
  })

  it.each([
    ['1 ms before the trial end', 1, 'trial'],
    ['exactly at the trial end', 0, 'blocked'],
    ['1 ms after the trial end', -1, 'blocked'],
  ] as const)('reports a trial %s', async (_, remaining, status) => {
    const trialEndsAt = new Date(NOW.getTime() + remaining)
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({ trialStartedAt: TRIAL_STARTED_AT, trialEndsAt }),
    )

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({
      ...plan,
      status,
      trialStartedAt: TRIAL_STARTED_AT,
      trialEndsAt,
      trialUsedByEmail: false,
      canCancel: false,
    })
  })

  it('reports a shop blocked because the email already used a trial', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({
        status: 'blocked',
        trialStartedAt: undefined,
        trialEndsAt: undefined,
      }),
    )

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({
      ...plan,
      status: 'blocked',
      trialUsedByEmail: true,
      canCancel: false,
    })
  })

  it('keeps the trial dates of a shop stored as blocked after its trial', async () => {
    const trialEndsAt = new Date('2026-06-10T12:00:00.000Z')
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({
        status: 'blocked',
        trialStartedAt: TRIAL_STARTED_AT,
        trialEndsAt,
      }),
    )

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({
      ...plan,
      status: 'blocked',
      trialStartedAt: TRIAL_STARTED_AT,
      trialEndsAt,
      trialUsedByEmail: false,
      canCancel: false,
    })
  })

  it.each([
    'active',
    'grace-period',
    'cancellation-scheduled',
    'initial-payment-pending',
    'deletion-scheduled',
    'deleted',
  ] as const)('reports the stored %s status', async (status) => {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({
        status,
        trialStartedAt: undefined,
        trialEndsAt: undefined,
      }),
    )

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({ ...plan, status, trialUsedByEmail: false, canCancel: false })
  })

  it('adds the period and the payment method of an active subscription', async () => {
    const currentPeriodStartedAt = new Date('2026-06-05T13:00:00.000Z')
    const currentPeriodEndsAt = new Date('2026-07-05T00:00:00.000Z')
    const paymentMethod = {
      type: 'card',
      status: 'active',
      brand: 'VISA',
      lastFourDigits: '4242',
      expirationMonth: 8,
      expirationYear: 2029,
    } as const
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({
        status: 'active',
        trialStartedAt: TRIAL_STARTED_AT,
        trialEndsAt: new Date('2026-06-10T12:00:00.000Z'),
        currentPeriodStartedAt,
        currentPeriodEndsAt,
        paymentMethod,
      }),
    )

    const summary = await useCase.execute({ establishmentId: 'establishment-id' })

    expect(summary).toMatchObject({
      status: 'active',
      currentPeriodStartedAt,
      currentPeriodEndsAt,
      paymentMethod,
    })
  })

  it('has no latest checkout for a shop that never started one', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(SubscriptionFaker.fake())

    const summary = await useCase.execute({ establishmentId: 'establishment-id' })

    expect(checkouts.findLatestByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
      'establishment-id',
    )
    expect(summary.latestCheckout).toBeUndefined()
  })

  it('reports an open checkout with its address', async () => {
    const expiresAt = new Date('2026-06-15T13:05:00.000Z')
    subscriptions.findByEstablishmentId.mockResolvedValue(SubscriptionFaker.fake())
    checkouts.findLatestByEstablishmentId.mockResolvedValue(
      BillingCheckoutFaker.fake({
        status: 'open',
        paymentMethod: 'automatic-pix',
        expiresAt,
        url: 'https://asaas.example/invoice/pay_1',
      }),
    )

    const summary = await useCase.execute({ establishmentId: 'establishment-id' })

    expect(summary.latestCheckout).toStrictEqual({
      status: 'open',
      paymentMethod: 'automatic-pix',
      expiresAt,
      url: 'https://asaas.example/invoice/pay_1',
    })
  })

  it('reports an open checkout that is still being prepared without an address', async () => {
    const expiresAt = new Date('2026-06-15T13:05:00.000Z')
    subscriptions.findByEstablishmentId.mockResolvedValue(SubscriptionFaker.fake())
    checkouts.findLatestByEstablishmentId.mockResolvedValue(
      BillingCheckoutFaker.fake({ status: 'open', expiresAt, url: undefined }),
    )

    const summary = await useCase.execute({ establishmentId: 'establishment-id' })

    expect(summary.latestCheckout).toStrictEqual({
      status: 'open',
      paymentMethod: 'card',
      expiresAt,
    })
  })

  it.each(['paid', 'declined', 'cancelled', 'expired'] as const)(
    'reports a %s checkout without its address',
    async (status) => {
      const expiresAt = new Date('2026-06-10T13:05:00.000Z')
      subscriptions.findByEstablishmentId.mockResolvedValue(SubscriptionFaker.fake())
      checkouts.findLatestByEstablishmentId.mockResolvedValue(
        BillingCheckoutFaker.fake({
          status,
          expiresAt,
          url: 'https://asaas.example/checkout/old',
        }),
      )

      const summary = await useCase.execute({ establishmentId: 'establishment-id' })

      expect(summary.latestCheckout).toStrictEqual({
        status,
        paymentMethod: 'card',
        expiresAt,
      })
    },
  )

  it('reports the latest checkout of a shop that has no subscription', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(undefined)
    checkouts.findLatestByEstablishmentId.mockResolvedValue(
      BillingCheckoutFaker.fake({ status: 'cancelled', url: undefined }),
    )

    const summary = await useCase.execute({ establishmentId: 'establishment-id' })

    expect(summary).toMatchObject({
      status: 'pending',
      latestCheckout: { status: 'cancelled' },
    })
  })

  describe('cancellation', () => {
    function givenSubscription(overrides: Partial<Subscription> = {}) {
      subscriptions.findByEstablishmentId.mockResolvedValue(
        SubscriptionFaker.fake({
          id: 'subscription-id',
          status: 'active',
          currentPeriodEndsAt: DUE_DATE,
          providerSubscriptionId: 'sub_1',
          paymentMethod: { type: 'card', status: 'active' },
          ...overrides,
        }),
      )
    }

    function summarizeAt(now: Date) {
      datetimeProvider.now.mockReturnValue(now)

      return useCase.execute({ establishmentId: 'establishment-id' })
    }

    it.each([
      ['card', new Date('2026-07-02T12:00:00.000Z'), true],
      ['automatic-pix', new Date('2026-07-02T12:00:00.000Z'), true],
      ['card', new Date(DUE_DATE_BEGINS_AT.getTime() - 1), true],
      ['card', DUE_DATE_BEGINS_AT, false],
    ] as const)(
      'tells whether an active %s shop can cancel at %s',
      async (type, now, canCancel) => {
        givenSubscription({ paymentMethod: { type, status: 'active' } })

        await expect(summarizeAt(now)).resolves.toMatchObject({
          status: 'active',
          canCancel,
        })
      },
    )

    it.each([
      ['no period end', { currentPeriodEndsAt: undefined }],
      ['no Asaas subscription', { providerSubscriptionId: undefined }],
    ])('does not offer cancelling with %s', async (_, overrides) => {
      givenSubscription(overrides)

      const summary = await summarizeAt(REQUESTED_AT)

      expect(summary.canCancel).toBe(false)
    })

    it('has no cancellation for a resumed active shop with a history', async () => {
      givenSubscription()
      cancellations.findLatestBySubscriptionId.mockResolvedValue(cancellationRow)

      const summary = await summarizeAt(REQUESTED_AT)

      expect(cancellations.findLatestBySubscriptionId).toHaveBeenCalledExactlyOnceWith(
        'subscription-id',
      )
      expect(summary).not.toHaveProperty('cancellation')
    })

    it.each([
      [
        '1 ms before the access end',
        new Date(ACCESS_ENDS_AT.getTime() - 1),
        'cancellation-scheduled',
      ],
      ['exactly at the access end', ACCESS_ENDS_AT, 'blocked'],
      ['1 ms after the access end', new Date(ACCESS_ENDS_AT.getTime() + 1), 'blocked'],
    ] as const)('summarizes a cancelled cycle %s', async (_, now, status) => {
      givenSubscription({
        status: 'cancellation-scheduled',
        cancellationScheduledAt: ACCESS_ENDS_AT,
      })
      cancellations.findLatestBySubscriptionId.mockResolvedValue(cancellationRow)

      const summary = await summarizeAt(now)

      expect(summary).toMatchObject({ status, canCancel: false })
      expect(summary.cancellation).toStrictEqual(cancellation)
    })

    it('keeps the cancellation of a shop blocked after a declined new subscription', async () => {
      givenSubscription({
        status: 'blocked',
        cancellationScheduledAt: ACCESS_ENDS_AT,
      })
      cancellations.findLatestBySubscriptionId.mockResolvedValue(cancellationRow)

      const summary = await summarizeAt(new Date('2026-07-20T12:00:00.000Z'))

      expect(summary.status).toBe('blocked')
      expect(summary.cancellation).toStrictEqual(cancellation)
    })

    it('has no cancellation when the history holds no row', async () => {
      givenSubscription({
        status: 'cancellation-scheduled',
        cancellationScheduledAt: ACCESS_ENDS_AT,
      })
      cancellations.findLatestBySubscriptionId.mockResolvedValue(undefined)

      const summary = await summarizeAt(REQUESTED_AT)

      expect(summary).not.toHaveProperty('cancellation')
    })
  })
})
