import { createElement, type PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  BillingAccessPendingStatus,
  ScoopsCompletePlan,
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { AccountFaker } from '@scoops/core/identity/domain/entities/fakers'
import {
  EstablishmentTimezone,
  UserProfile,
} from '@scoops/core/identity/domain/structures'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'
import { useTrialBanner } from '../use-trial-banner'

vi.mock('@/ui/shared/hooks/use-auth-context', () => ({ useAuthContext: vi.fn() }))
vi.mock('@/ui/shared/hooks/use-rest-context', () => ({ useRestContext: vi.fn() }))

const useAuthContextMock = vi.mocked(useAuthContext)
const useRestContextMock = vi.mocked(useRestContext)

const SECOND_IN_MS = 1000
const MINUTE_IN_MS = 60 * SECOND_IN_MS
const HOUR_IN_MS = 60 * MINUTE_IN_MS
const DAY_IN_MS = 24 * HOUR_IN_MS
// 23h in São Paulo on 15 June, already 16 June in UTC.
const TRIAL_ENDS_AT = new Date('2026-06-16T02:00:00.000Z')

const manager = AccountFaker.fake({ profile: UserProfile.Manager })
const operator = AccountFaker.fake({ profile: UserProfile.Operator })

const getCurrentSubscriptionMock = vi.fn()
const getEstablishmentSettingsMock = vi.fn()

function subscriptionSummary(
  overrides: Partial<SubscriptionSummary> = {},
): SubscriptionSummary {
  return {
    status: SubscriptionStatus.Trial,
    planCode: ScoopsCompletePlan.code,
    planName: ScoopsCompletePlan.name,
    monthlyPrice: ScoopsCompletePlan.monthlyPrice,
    trialStartedAt: new Date(TRIAL_ENDS_AT.getTime() - 14 * DAY_IN_MS),
    trialEndsAt: TRIAL_ENDS_AT,
    trialUsedByEmail: false,
    canCancel: false,
    ...overrides,
  }
}

function mockAccount(account: typeof manager | null) {
  useAuthContextMock.mockReturnValue({
    account,
    retryLocalAccess: vi.fn(),
  } as unknown as ReturnType<typeof useAuthContext>)
}

function mockSubscription(summary: SubscriptionSummary) {
  getCurrentSubscriptionMock.mockResolvedValue(new RestResponse({ body: summary }))
}

function setRemaining(remainingInMs: number) {
  vi.setSystemTime(new Date(TRIAL_ENDS_AT.getTime() - remainingInMs))
}

async function advance(durationInMs: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(durationInMs)
  })
}

async function renderTrialBanner() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = renderHook(() => useTrialBanner(), {
    wrapper: ({ children }: PropsWithChildren) =>
      createElement(QueryClientProvider, { client }, children),
  })
  // The summary and then the timezone resolve without moving the clock further.
  await advance(1)
  await advance(1)

  return view
}

describe('useTrialBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setRemaining(3 * DAY_IN_MS)
    mockAccount(manager)
    getCurrentSubscriptionMock.mockReset()
    getEstablishmentSettingsMock.mockReset()
    mockSubscription(subscriptionSummary())
    getEstablishmentSettingsMock.mockResolvedValue(
      new RestResponse({
        body: { establishment: { timeZone: EstablishmentTimezone.SaoPaulo } },
      }),
    )
    useRestContextMock.mockReturnValue({
      billingService: { getCurrentSubscription: getCurrentSubscriptionMock },
      identityService: { getEstablishmentSettings: getEstablishmentSettingsMock },
    } as unknown as ReturnType<typeof useRestContext>)
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it.each([
    [7 * DAY_IN_MS, '7 dias'],
    [6 * DAY_IN_MS + SECOND_IN_MS, '7 dias'],
    [DAY_IN_MS + SECOND_IN_MS, '2 dias'],
    [DAY_IN_MS, '1 dia'],
    [2 * HOUR_IN_MS + 10 * MINUTE_IN_MS, '1 dia'],
  ])('rounds the %i ms left up to "%s"', async (remainingInMs, label) => {
    setRemaining(remainingInMs)

    const { result } = await renderTrialBanner()

    expect(result.current.isVisible).toBe(true)
    expect(result.current.remainingDaysLabel).toBe(label)
  })

  it.each([
    [EstablishmentTimezone.SaoPaulo, '15 de junho de 2026'],
    [EstablishmentTimezone.Noronha, '16 de junho de 2026'],
  ])('writes the end date in the %s shop timezone', async (timeZone, date) => {
    getEstablishmentSettingsMock.mockResolvedValue(
      new RestResponse({ body: { establishment: { timeZone } } }),
    )

    const { result } = await renderTrialBanner()

    expect(result.current.trialEndDate).toBe(date)
  })

  it.each([
    ['more than 7 days are left', 8 * DAY_IN_MS],
    ['the trial has just ended', 0],
    ['the trial ended an hour ago', -HOUR_IN_MS],
  ])('stays hidden and skips the timezone read when %s', async (_name, remainingInMs) => {
    setRemaining(remainingInMs)

    const { result } = await renderTrialBanner()

    expect(result.current.isVisible).toBe(false)
    expect(result.current.trialEndDate).toBeNull()
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(1)
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
  })

  it.each([
    subscriptionSummary({ status: SubscriptionStatus.Blocked }),
    subscriptionSummary({
      status: BillingAccessPendingStatus,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    }),
  ])('stays hidden for a $status subscription', async (summary) => {
    mockSubscription(summary)

    const { result } = await renderTrialBanner()

    expect(result.current.isVisible).toBe(false)
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
  })

  it.each([
    ['an Operator', operator],
    ['an unresolved account', null],
  ])('reads nothing for %s', async (_name, account) => {
    mockAccount(account)

    const { result } = await renderTrialBanner()

    expect(result.current.isVisible).toBe(false)
    expect(getCurrentSubscriptionMock).not.toHaveBeenCalled()
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
  })

  it('hides cached billing data once the same shop account is an Operator', async () => {
    const { result, rerender } = await renderTrialBanner()
    expect(result.current.isVisible).toBe(true)

    mockAccount({ ...operator, establishmentId: manager.establishmentId })
    rerender()

    expect(result.current.isVisible).toBe(false)
  })

  it('stays hidden when the subscription read fails', async () => {
    getCurrentSubscriptionMock.mockResolvedValue(
      new RestResponse({ statusCode: 500, errorMessage: 'Indisponível.' }),
    )

    const { result } = await renderTrialBanner()

    expect(result.current.isVisible).toBe(false)
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
  })

  it('stays hidden when the shop timezone cannot be read', async () => {
    getEstablishmentSettingsMock.mockResolvedValue(
      new RestResponse({ statusCode: 500, errorMessage: 'Indisponível.' }),
    )

    const { result } = await renderTrialBanner()

    expect(result.current.isVisible).toBe(false)
  })

  it('appears when an open session reaches the last 7 days', async () => {
    setRemaining(7 * DAY_IN_MS + 30 * SECOND_IN_MS)
    const { result } = await renderTrialBanner()
    expect(result.current.isVisible).toBe(false)

    await advance(30 * SECOND_IN_MS)
    await advance(1)

    expect(result.current.isVisible).toBe(true)
    expect(result.current.remainingDaysLabel).toBe('7 dias')
  })

  it('counts down and disappears for good when the trial ends', async () => {
    setRemaining(DAY_IN_MS + 90 * SECOND_IN_MS)
    const { result } = await renderTrialBanner()
    expect(result.current.remainingDaysLabel).toBe('2 dias')

    await advance(90 * SECOND_IN_MS)
    expect(result.current.remainingDaysLabel).toBe('1 dia')

    await advance(DAY_IN_MS)
    expect(result.current.isVisible).toBe(false)

    await advance(DAY_IN_MS)
    expect(result.current.isVisible).toBe(false)
  })

  it('stops its clock when unmounted', async () => {
    const { unmount } = await renderTrialBanner()
    const timersWhileMounted = vi.getTimerCount()

    unmount()

    expect(vi.getTimerCount()).toBeLessThan(timersWhileMounted)
  })
})
