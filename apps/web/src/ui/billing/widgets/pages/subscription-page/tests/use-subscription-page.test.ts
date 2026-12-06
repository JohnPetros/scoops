import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  BillingAccessLevel,
  BillingAccessPendingStatus,
  ScoopsCompletePlan,
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import { RestContext } from '@/ui/shared/contexts/rest-context'
import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'

import { useSubscriptionPage } from '../use-subscription-page'

vi.mock('@/ui/shared/hooks/use-auth-context', () => ({ useAuthContext: vi.fn() }))

const useAuthContextMock = vi.mocked(useAuthContext)
const getAccessMock = vi.fn()
const getCurrentSubscriptionMock = vi.fn()
const getEstablishmentSettingsMock = vi.fn()

describe('useSubscriptionPage', () => {
  function renderSubscriptionPage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const value = {
      billingService: {
        getAccess: getAccessMock,
        getCurrentSubscription: getCurrentSubscriptionMock,
      },
      identityService: { getEstablishmentSettings: getEstablishmentSettingsMock },
    }

    return renderHook(() => useSubscriptionPage(), {
      wrapper: ({ children }: PropsWithChildren) =>
        createElement(
          RestContext.Provider,
          { value: value as never },
          createElement(QueryClientProvider, { client: queryClient }, children),
        ),
    })
  }

  function fakeSummary(
    overrides: Partial<SubscriptionSummary> = {},
  ): SubscriptionSummary {
    return {
      status: SubscriptionStatus.Trial,
      planCode: ScoopsCompletePlan.code,
      planName: ScoopsCompletePlan.name,
      monthlyPrice: ScoopsCompletePlan.monthlyPrice,
      // 02:00 UTC is still the previous day in the shop's timezone.
      trialStartedAt: new Date('2026-06-02T02:00:00.000Z'),
      trialEndsAt: new Date('2026-06-16T02:00:00.000Z'),
      trialUsedByEmail: false,
      ...overrides,
    }
  }

  function mockSummary(overrides: Partial<SubscriptionSummary> = {}) {
    getCurrentSubscriptionMock.mockResolvedValue(
      new RestResponse({ body: fakeSummary(overrides) }),
    )
  }

  // Each pass renders, so that a query enabled by the previous one can answer.
  async function settle(milliseconds = 0) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(milliseconds)
    })
    for (let pass = 0; pass < 5; pass += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })
    }
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-06T02:00:00.000Z'))
    useAuthContextMock.mockReturnValue({
      account: { establishmentId: 'establishment-1' },
      retryLocalAccess: vi.fn(),
    } as never)
    mockSummary()
    getEstablishmentSettingsMock.mockResolvedValue(
      new RestResponse({
        body: { establishment: { timeZone: 'America/Sao_Paulo' } },
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('describes a running trial in the shop timezone', async () => {
    const { result } = renderSubscriptionPage()
    expect(result.current.view).toBe('loading')
    expect(result.current.statusPill).toBeUndefined()
    expect(result.current.monthlyPrice).toBe('')
    expect(result.current.planName).toBe('')

    await settle()

    expect(result.current.view).toBe('trial')
    expect(result.current.planName).toBe('Scoops Completo')
    expect(result.current.monthlyPrice.replace(/\s/, ' ')).toBe('R$ 99,90')
    expect(result.current.trialEndDate).toBe('15 de junho de 2026')
    expect(result.current.statusPill).toEqual({
      icon: 'hourglass',
      label: 'Em teste até 15 de junho',
      tone: 'info',
    })
    expect(result.current.trialProgress).toEqual({
      startDay: '1 jun',
      endDay: '15 jun',
      isEnding: false,
      percentage: 29,
      remainingDays: '10 dias',
      remainingDaysSuffix: 'restantes',
    })
    expect(result.current.blockedTitle).toBe('')
    expect(getAccessMock).not.toHaveBeenCalled()
  })

  it('marks the last seven days as ending and counts a single day', async () => {
    vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'))
    const { result } = renderSubscriptionPage()

    await settle()

    expect(result.current.statusPill?.tone).toBe('warning')
    expect(result.current.trialProgress).toMatchObject({
      isEnding: true,
      remainingDays: '1 dia',
      remainingDaysSuffix: 'restante',
    })
  })

  it('reads the summary again when the trial ends on an open page', async () => {
    vi.setSystemTime(new Date('2026-06-16T01:59:00.000Z'))
    const { result } = renderSubscriptionPage()
    await settle()
    expect(result.current.view).toBe('trial')
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(1)

    // The server clock is behind, so the first read still answers with the trial.
    await settle(60_000)
    expect(result.current.view).toBe('trial')
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(2)

    mockSummary({ status: SubscriptionStatus.Blocked })
    await settle(10_000)

    expect(result.current.view).toBe('blocked')
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(3)

    await settle(60_000)
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(3)
  })

  it('reveals the checkout notice only after subscribing', async () => {
    const { result } = renderSubscriptionPage()
    await settle()
    expect(result.current.checkoutNotice).toBe('')

    act(() => result.current.handleSubscribe())

    expect(result.current.checkoutNotice).toBe(
      'O checkout abre em breve. Nada é cobrado agora.',
    )
  })

  it('names the trial end date for a shop blocked after its trial', async () => {
    mockSummary({ status: SubscriptionStatus.Blocked })
    const { result } = renderSubscriptionPage()

    await settle()

    expect(result.current.view).toBe('blocked')
    expect(result.current.statusPill?.label).toBe('Bloqueada')
    expect(result.current.blockedTitle).toBe(
      'O teste terminou em 15 de junho de 2026 sem pagamento confirmado',
    )
    expect(result.current.trialProgress).toBeUndefined()
    expect(result.current.trialEndDate).toBe('')
  })

  it.each([
    [true, 'Este e-mail já usou o período de teste. Assine para liberar a loja.'],
    [false, 'O teste terminou sem pagamento confirmado'],
  ])(
    'explains a block without trial dates when the email is reused: %s',
    async (trialUsedByEmail, title) => {
      mockSummary({
        status: SubscriptionStatus.Blocked,
        trialStartedAt: undefined,
        trialEndsAt: undefined,
        trialUsedByEmail,
      })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('blocked')
      expect(result.current.blockedTitle).toBe(title)
    },
  )

  it.each([
    ['an unsupported status', { status: SubscriptionStatus.Active }],
    ['a trial without dates', { trialStartedAt: undefined }],
  ])('fails closed for %s', async (_case, overrides) => {
    mockSummary(overrides)
    const { result } = renderSubscriptionPage()

    await settle()

    expect(result.current.view).toBe('error')
  })

  it('recovers from a failed summary read on retry', async () => {
    getCurrentSubscriptionMock.mockResolvedValueOnce(
      new RestResponse({ statusCode: 500, errorMessage: 'Falha' }),
    )
    const { result } = renderSubscriptionPage()
    await settle()
    expect(result.current.view).toBe('error')

    await act(async () => result.current.handleRetry())
    await settle()

    expect(result.current.view).toBe('trial')
  })

  it('fails when the shop timezone cannot be read', async () => {
    getEstablishmentSettingsMock.mockResolvedValue(
      new RestResponse({ statusCode: 500, errorMessage: 'Falha' }),
    )
    const { result } = renderSubscriptionPage()

    await settle()

    expect(result.current.view).toBe('error')
  })

  it('polls access while preparing and reads the summary again once it changes', async () => {
    mockSummary({
      status: BillingAccessPendingStatus,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    })
    getAccessMock.mockResolvedValue(
      new RestResponse({
        body: {
          level: BillingAccessLevel.Restricted,
          status: BillingAccessPendingStatus,
        },
      }),
    )
    const { result } = renderSubscriptionPage()
    await settle()
    expect(result.current.view).toBe('preparing')
    expect(result.current.statusPill?.label).toBe('Preparando teste')

    await settle(3000)
    expect(getAccessMock).toHaveBeenCalledTimes(2)
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(1)

    mockSummary()
    getAccessMock.mockResolvedValue(
      new RestResponse({
        body: { level: BillingAccessLevel.Full, status: SubscriptionStatus.Trial },
      }),
    )
    await settle(3000)
    await settle()

    expect(result.current.view).toBe('trial')
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(2)

    await settle(9000)
    expect(getAccessMock).toHaveBeenCalledTimes(3)
  })
})
