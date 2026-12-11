import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import { SubscriptionFaker } from '#billing/domain/entities/fakers/index.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { GetBillingAccessUseCase } from '#billing/use-cases/get-billing-access-use-case.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'

const NOW = new Date('2026-06-15T12:00:00.000Z')
const ONE_MILLISECOND_BEFORE_NOW = new Date(NOW.getTime() - 1)
const ONE_MILLISECOND_AFTER_NOW = new Date(NOW.getTime() + 1)

describe('Get Billing Access Use Case', () => {
  let subscriptions: MockProxy<SubscriptionsRepository>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let useCase: GetBillingAccessUseCase

  beforeEach(() => {
    subscriptions = mock<SubscriptionsRepository>()
    datetimeProvider = mock<DatetimeProvider>()
    datetimeProvider.now.mockReturnValue(NOW)
    useCase = new GetBillingAccessUseCase(subscriptions, datetimeProvider)
  })

  function evaluate(overrides: Partial<Subscription>) {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake(overrides),
    )

    return useCase.execute({ establishmentId: 'establishment-id' })
  }

  it('restricts a shop without a subscription as pending', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

    await expect(
      useCase.execute({ establishmentId: 'establishment-id' }),
    ).resolves.toEqual({ level: 'restricted', status: 'pending' })
    expect(subscriptions.findByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
      'establishment-id',
    )
  })

  it.each([
    ['1 ms before the trial end', ONE_MILLISECOND_AFTER_NOW, 'full', 'trial'],
    ['exactly at the trial end', NOW, 'restricted', 'blocked'],
    ['1 ms after the trial end', ONE_MILLISECOND_BEFORE_NOW, 'restricted', 'blocked'],
  ] as const)('evaluates a trial %s', async (_, trialEndsAt, level, status) => {
    await expect(evaluate({ status: 'trial', trialEndsAt })).resolves.toEqual({
      level,
      status,
    })
  })

  it.each([
    ['blocked', 'restricted'],
    ['deletion-scheduled', 'restricted'],
    ['deleted', 'none'],
    ['active', 'full'],
    ['grace-period', 'full'],
    ['cancellation-scheduled', 'full'],
  ] as const)('gives a %s subscription %s access', async (status, level) => {
    await expect(
      evaluate({ status, trialEndsAt: ONE_MILLISECOND_BEFORE_NOW }),
    ).resolves.toEqual({ level, status })
  })

  it.each([
    ['without a trial end', undefined, 'restricted'],
    ['1 ms before its trial end', ONE_MILLISECOND_AFTER_NOW, 'full'],
    ['exactly at its trial end', NOW, 'restricted'],
    ['1 ms after its trial end', ONE_MILLISECOND_BEFORE_NOW, 'restricted'],
  ] as const)('evaluates a pending initial payment %s', async (_, trialEndsAt, level) => {
    await expect(
      evaluate({ status: 'initial-payment-pending', trialEndsAt }),
    ).resolves.toEqual({ level, status: 'initial-payment-pending' })
  })

  it.each([
    [
      '1 ms before the access end',
      '2026-07-16T02:59:59.999Z',
      'full',
      'cancellation-scheduled',
    ],
    ['exactly at the access end', '2026-07-16T03:00:00.000Z', 'restricted', 'blocked'],
    ['1 ms after the access end', '2026-07-16T03:00:00.001Z', 'restricted', 'blocked'],
  ] as const)('evaluates a cancelled cycle %s', async (_, now, level, status) => {
    datetimeProvider.now.mockReturnValue(new Date(now))

    await expect(
      evaluate({
        status: 'cancellation-scheduled',
        cancellationScheduledAt: new Date('2026-07-16T03:00:00.000Z'),
      }),
    ).resolves.toEqual({ level, status })
  })
})
