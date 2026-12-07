import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import { SubscriptionFaker } from '#billing/domain/entities/fakers/index.ts'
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

describe('Get Subscription Summary Use Case', () => {
  let subscriptions: MockProxy<SubscriptionsRepository>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let useCase: GetSubscriptionSummaryUseCase

  beforeEach(() => {
    subscriptions = mock<SubscriptionsRepository>()
    datetimeProvider = mock<DatetimeProvider>()
    datetimeProvider.now.mockReturnValue(NOW)
    useCase = new GetSubscriptionSummaryUseCase(subscriptions, datetimeProvider)
  })

  it('summarizes a shop without a subscription as pending', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({ ...plan, status: 'pending', trialUsedByEmail: false })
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
    ).resolves.toEqual({ ...plan, status: 'blocked', trialUsedByEmail: true })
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
    ).resolves.toEqual({ ...plan, status, trialUsedByEmail: false })
  })
})
