import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import {
  BillingAccessLevel,
  BillingAccessPendingStatus,
  BillingCheckoutStatus,
  PaymentMethodStatus,
  PaymentMethodType,
  ScoopsCompletePlan,
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { HTTP_STATUS_CODE } from '@scoops/core/shared/constants'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import { ROUTES } from '@/constants/routes'
import { RestContext } from '@/ui/shared/contexts/rest-context'
import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useExternalNavigation, useNavigation } from '@/ui/shared/hooks/use-navigation'
import { useUrlPathname } from '@/ui/shared/hooks/use-url-pathname'
import { showErrorToast } from '@/ui/shared/notifications'

import { useSubscriptionPage } from '../use-subscription-page'

vi.mock('@/ui/shared/hooks/use-auth-context', () => ({ useAuthContext: vi.fn() }))
vi.mock('@/ui/shared/hooks/use-navigation', () => ({
  useNavigation: vi.fn(),
  useExternalNavigation: vi.fn(),
}))
vi.mock('@/ui/shared/hooks/use-url-pathname', () => ({ useUrlPathname: vi.fn() }))
vi.mock('@/ui/shared/notifications', () => ({ showErrorToast: vi.fn() }))

const useAuthContextMock = vi.mocked(useAuthContext)
const useNavigationMock = vi.mocked(useNavigation)
const useExternalNavigationMock = vi.mocked(useExternalNavigation)
const useUrlPathnameMock = vi.mocked(useUrlPathname)
const showErrorToastMock = vi.mocked(showErrorToast)
const cancelSubscriptionMock = vi.fn()
const getAccessMock = vi.fn()
const getBillingProfileMock = vi.fn()
const getCurrentSubscriptionMock = vi.fn()
const getEstablishmentSettingsMock = vi.fn()
const navigateToPathMock = vi.fn()
const navigateToExternalUrlMock = vi.fn()

function readFinalFocus({
  finalFocus,
}: Pick<ReturnType<typeof useSubscriptionPage>['detailsDialog'], 'finalFocus'>) {
  return typeof finalFocus === 'function' ? finalFocus('mouse') : undefined
}

describe('useSubscriptionPage', () => {
  let queryClient: QueryClient

  function renderSubscriptionPage() {
    const value = {
      billingService: {
        cancelSubscription: cancelSubscriptionMock,
        getAccess: getAccessMock,
        getBillingProfile: getBillingProfileMock,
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
      canCancel: false,
      ...overrides,
    }
  }

  function fakeActiveSummary(
    overrides: Partial<SubscriptionSummary> = {},
  ): SubscriptionSummary {
    return fakeSummary({
      status: SubscriptionStatus.Active,
      currentPeriodStartedAt: new Date('2026-06-05T00:00:00.000Z'),
      currentPeriodEndsAt: new Date('2026-07-05T00:00:00.000Z'),
      paymentMethod: {
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
        lastFourDigits: '4242',
        expirationMonth: 8,
        expirationYear: 2029,
      },
      ...overrides,
    })
  }

  // Paid on 15 June, cancelled on 2 July: access ends at midnight of 16 July.
  function fakeScheduledSummary(
    overrides: Partial<SubscriptionSummary> = {},
  ): SubscriptionSummary {
    return fakeActiveSummary({
      status: SubscriptionStatus.CancellationScheduled,
      currentPeriodStartedAt: new Date('2026-06-15T00:00:00.000Z'),
      currentPeriodEndsAt: new Date('2026-07-15T00:00:00.000Z'),
      cancellation: {
        requestedAt: new Date('2026-07-02T15:00:00.000Z'),
        requestedByName: 'Carlo Mendes',
        accessEndsAt: new Date('2026-07-16T03:00:00.000Z'),
      },
      ...overrides,
    })
  }

  // Stands for the heading that a view renders with the ref it receives.
  function attachHeading(ref: unknown) {
    const heading = document.createElement('h3')
    heading.tabIndex = -1
    document.body.append(heading)
    ;(ref as { current: HTMLElement | null }).current = heading

    return heading
  }

  function readCancelFinalFocus(
    dialog: ReturnType<typeof useSubscriptionPage>['cancelDialog'],
  ) {
    return dialog?.finalFocus?.()
  }

  function fakeOpenCheckout(
    overrides: Partial<NonNullable<SubscriptionSummary['latestCheckout']>> = {},
  ): NonNullable<SubscriptionSummary['latestCheckout']> {
    return {
      status: BillingCheckoutStatus.Open,
      paymentMethod: PaymentMethodType.Card,
      expiresAt: new Date('2026-06-06T18:05:00.000Z'),
      url: 'https://sandbox.asaas.com/checkoutSession/show?id=abc',
      ...overrides,
    }
  }

  function mockSummary(overrides: Partial<SubscriptionSummary> = {}) {
    getCurrentSubscriptionMock.mockResolvedValue(
      new RestResponse({ body: fakeSummary(overrides) }),
    )
  }

  function mockSummaryBody(summary: SubscriptionSummary) {
    getCurrentSubscriptionMock.mockResolvedValue(new RestResponse({ body: summary }))
  }

  function mockProfile(billingProfile = BillingProfileFaker.fake()) {
    getBillingProfileMock.mockResolvedValue(new RestResponse({ body: billingProfile }))

    return billingProfile
  }

  function mockSearch(search: Record<string, unknown>) {
    useUrlPathnameMock.mockReturnValue({ pathname: ROUTES.subscription, search })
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
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthContextMock.mockReturnValue({
      account: { establishmentId: 'establishment-1' },
      retryLocalAccess: vi.fn(),
    } as never)
    useNavigationMock.mockReturnValue({
      navigateTo: vi.fn(),
      navigateToPath: navigateToPathMock,
    })
    useExternalNavigationMock.mockReturnValue({
      navigateToExternalUrl: navigateToExternalUrlMock,
    })
    mockSearch({})
    mockSummary()
    mockProfile()
    getEstablishmentSettingsMock.mockResolvedValue(
      new RestResponse({
        body: { establishment: { timeZone: 'America/Sao_Paulo' } },
      }),
    )
  })

  afterEach(() => {
    cleanup()
    document.body.replaceChildren()
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('describes a running trial in the shop timezone', async () => {
    const { result } = renderSubscriptionPage()
    expect(result.current.view).toBe('loading')
    expect(result.current.statusPill).toBeUndefined()
    expect(result.current.trialView).toBeUndefined()

    await settle()

    expect(result.current.view).toBe('trial')
    expect(result.current.trialView?.planName).toBe('Scoops Completo')
    expect(result.current.trialView?.monthlyPrice.replace(/\s/, ' ')).toBe('R$ 99,90')
    expect(result.current.trialView?.endDate).toBe('15 de junho de 2026')
    expect(result.current.statusPill).toEqual({
      icon: 'hourglass',
      label: 'Em teste até 15 de junho',
      tone: 'info',
    })
    expect(result.current.trialView?.progress).toEqual({
      startDay: '1 jun',
      endDay: '15 jun',
      isEnding: false,
      percentage: 29,
      remainingDays: '10 dias',
      remainingDaysSuffix: 'restantes',
    })
    expect(result.current.trialView?.openCheckout).toBeUndefined()
    expect(result.current.blockedView).toBeUndefined()
    expect(result.current.pendingPaymentView).toBeUndefined()
    expect(result.current.activeView).toBeUndefined()
    expect(result.current.checkoutReturnMessage).toBeUndefined()
    expect(getAccessMock).not.toHaveBeenCalled()
  })

  it('marks the last seven days as ending and counts a single day', async () => {
    vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'))
    const { result } = renderSubscriptionPage()

    await settle()

    expect(result.current.statusPill?.tone).toBe('warning')
    expect(result.current.trialView?.progress).toMatchObject({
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

  it('names the trial end date for a shop blocked after its trial', async () => {
    mockSummary({ status: SubscriptionStatus.Blocked })
    const { result } = renderSubscriptionPage()

    await settle()

    expect(result.current.view).toBe('blocked')
    expect(result.current.statusPill?.label).toBe('Bloqueada')
    expect(result.current.blockedView?.title).toBe(
      'O teste terminou em 15 de junho de 2026 sem pagamento confirmado',
    )
    expect(result.current.trialView).toBeUndefined()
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
      expect(result.current.blockedView?.title).toBe(title)
    },
  )

  it.each([
    ['an unsupported status', { status: SubscriptionStatus.GracePeriod }],
    ['a trial without dates', { trialStartedAt: undefined }],
    [
      'an active subscription without a period',
      { status: SubscriptionStatus.Active, currentPeriodEndsAt: undefined },
    ],
    [
      'an active subscription without a payment method',
      {
        status: SubscriptionStatus.Active,
        currentPeriodStartedAt: new Date('2026-06-05T00:00:00.000Z'),
        currentPeriodEndsAt: new Date('2026-07-05T00:00:00.000Z'),
      },
    ],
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
    expect(getBillingProfileMock).not.toHaveBeenCalled()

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

  describe('pending initial payment', () => {
    it('describes a pending payment that came from a valid trial', async () => {
      mockSummary({
        status: SubscriptionStatus.InitialPaymentPending,
        latestCheckout: fakeOpenCheckout(),
      })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('pending-payment')
      expect(result.current.statusPill).toEqual({
        icon: 'hourglass',
        label: 'Aguardando confirmação',
        tone: 'info',
      })
      expect(result.current.pendingPaymentView).toMatchObject({
        accessTitle: 'Acesso completo mantido',
        accessDescription:
          'Enquanto o Asaas analisa, a loja segue liberada até o fim do teste, em 15 de junho de 2026. Com a confirmação, os dias restantes terminam e o ciclo mensal começa.',
        paymentMethodType: PaymentMethodType.Card,
        trialProgress: { startDay: '1 jun', endDay: '15 jun', percentage: 29 },
      })
      expect(
        result.current.pendingPaymentView?.bannerDescription.replace(/\s/g, ' '),
      ).toBe(
        'O pagamento de R$ 99,90 no cartão de crédito foi feito e passa por uma análise de segurança. A assinatura fica ativa assim que o Asaas confirmar. Não pague de novo.',
      )
      expect(result.current.trialView).toBeUndefined()
    })

    it('describes a pending payment that came from a blocked shop paying by Pix', async () => {
      mockSummary({
        status: SubscriptionStatus.InitialPaymentPending,
        trialEndsAt: new Date('2026-06-01T02:00:00.000Z'),
        latestCheckout: fakeOpenCheckout({
          paymentMethod: PaymentMethodType.AutomaticPix,
        }),
      })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.pendingPaymentView).toMatchObject({
        accessTitle: 'Acesso liberado após a confirmação',
        accessDescription:
          'A loja continua bloqueada até o Asaas confirmar. Com a confirmação, todos os módulos voltam a abrir.',
        paymentMethodType: PaymentMethodType.AutomaticPix,
        trialProgress: undefined,
      })
      expect(result.current.pendingPaymentView?.bannerDescription).toContain(
        'no Pix Automático foi feito',
      )
    })

    it('shows the time of the last read in the shop timezone and refreshes it on demand', async () => {
      vi.setSystemTime(new Date('2026-06-06T17:32:00.000Z'))
      mockSummary({ status: SubscriptionStatus.InitialPaymentPending })
      const { result } = renderSubscriptionPage()
      await settle()
      expect(result.current.pendingPaymentView?.lastCheckedLabel).toBe(
        'Consultado às 14:32',
      )

      vi.setSystemTime(new Date('2026-06-06T17:40:00.000Z'))
      act(() => result.current.pendingPaymentView?.onRefresh())
      await settle()

      expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(2)
      expect(result.current.pendingPaymentView?.lastCheckedLabel).toBe(
        'Consultado às 14:40',
      )
    })

    it('falls back to the card when the pending summary names no attempt', async () => {
      mockSummary({ status: SubscriptionStatus.InitialPaymentPending })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.pendingPaymentView?.paymentMethodType).toBe(
        PaymentMethodType.Card,
      )
    })
  })

  describe('active subscription', () => {
    it('describes the period, the next charge and the card in UTC date-only values', async () => {
      vi.setSystemTime(new Date('2026-06-20T12:00:00.000Z'))
      mockSummaryBody(fakeActiveSummary())
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('active')
      expect(result.current.statusPill).toEqual({
        icon: 'circle-check',
        label: 'Assinatura ativa',
        tone: 'success',
      })
      expect(result.current.activeView).toMatchObject({
        paidOn: '5 jun',
        renewsOn: '5 jul',
        nextChargeDate: '5 de julho de 2026',
        percentage: 52,
        paymentMethod: { lastFourDigits: '4242' },
      })
      expect(result.current.activeView?.nextChargeDetail.replace(/\s/g, ' ')).toBe(
        'R$ 99,90 no cartão •••• 4242',
      )
    })

    it('names the automatic Pix as the way of the next charge', async () => {
      mockSummaryBody(
        fakeActiveSummary({
          paymentMethod: {
            type: PaymentMethodType.AutomaticPix,
            status: PaymentMethodStatus.Pending,
          },
        }),
      )
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.activeView?.nextChargeDetail.replace(/\s/g, ' ')).toBe(
        'R$ 99,90 no Pix Automático',
      )
    })

    it.each([
      [
        'a card',
        PaymentMethodType.Card,
        PaymentMethodStatus.Active,
        'R$ 99,90 no cartão',
        'Renovação automática',
      ],
      [
        'an authorized Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Active,
        'R$ 99,90 no Pix Automático',
        'Renovação automática',
      ],
      [
        'a pending Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Pending,
        'R$ 99,90 no Pix Automático',
        'Renovação automática',
      ],
      [
        'a refused Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Failed,
        'R$ 99,90 no Pix Automático',
        'Renovação automática',
      ],
      [
        'a cancelled Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Cancelled,
        'R$ 99,90 no Pix, sem débito automático',
        'Pagamento por Pix a cada mês',
      ],
    ])(
      'words the next charge and the renewal of %s',
      async (_case, type, status, nextChargeDetail, renewalLabel) => {
        mockSummaryBody(fakeActiveSummary({ paymentMethod: { type, status } }))
        const { result } = renderSubscriptionPage()

        await settle()

        expect(result.current.activeView?.nextChargeDetail.replace(/\s/g, ' ')).toBe(
          nextChargeDetail,
        )
        expect(result.current.activeView?.renewalLabel).toBe(renewalLabel)
      },
    )

    it('refreshes the access state when the page sees the subscription active', async () => {
      const invalidateQueriesSpy = vi.spyOn(queryClient, 'invalidateQueries')
      mockSummary()
      const { result } = renderSubscriptionPage()
      await settle()
      expect(invalidateQueriesSpy).not.toHaveBeenCalled()

      mockSummaryBody(fakeActiveSummary())
      await act(async () => result.current.handleRetry())
      await settle()

      expect(result.current.view).toBe('active')
      expect(invalidateQueriesSpy).toHaveBeenCalledWith({
        queryKey: ['billing', 'access'],
      })
    })
  })

  describe('cancellation', () => {
    it.each([true, false])(
      'offers the cancel action only as the summary allows it: %s',
      async (canCancel) => {
        mockSummaryBody(fakeActiveSummary({ canCancel }))
        const { result } = renderSubscriptionPage()

        await settle()

        expect(result.current.activeView?.canCancel).toBe(canCancel)
        // The dialog stays with the view, so a later read cannot remove it.
        expect(result.current.cancelDialog).toMatchObject({
          open: false,
          currentPeriodEndsAt: new Date('2026-07-05T00:00:00.000Z'),
        })
        expect(result.current.scheduledCancellationView).toBeUndefined()
        expect(result.current.announcement).toBe('')
      },
    )

    it('opens and closes the dialog and returns focus to the opener', async () => {
      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      const { result } = renderSubscriptionPage()
      await settle()
      const opener = document.createElement('button')
      document.body.append(opener)
      opener.focus()

      act(() => result.current.activeView?.onCancelSubscription())
      expect(result.current.cancelDialog?.open).toBe(true)
      act(() => result.current.cancelDialog?.onClose())

      expect(result.current.cancelDialog?.open).toBe(false)
      expect(readCancelFinalFocus(result.current.cancelDialog)).toBe(opener)
    })

    it('returns focus to the next charge when a new read removed the opener', async () => {
      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      const { result } = renderSubscriptionPage()
      await settle()
      const heading = attachHeading(result.current.activeView?.nextChargeHeadingRef)
      const opener = document.createElement('button')
      document.body.append(opener)
      opener.focus()
      act(() => result.current.activeView?.onCancelSubscription())

      mockSummaryBody(fakeActiveSummary({ canCancel: false }))
      await act(async () => result.current.handleRetry())
      await settle()
      opener.remove()

      expect(result.current.cancelDialog?.open).toBe(true)
      expect(readCancelFinalFocus(result.current.cancelDialog)).toBe(heading)
    })

    it('describes a scheduled cancellation with its dates and without checkout entries', async () => {
      vi.setSystemTime(new Date('2026-07-02T15:00:00.000Z'))
      mockSummaryBody(fakeScheduledSummary())
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('cancellation-scheduled')
      expect(result.current.statusPill).toEqual({
        icon: 'calendar-x',
        label: 'Cancelamento agendado',
        tone: 'warning',
      })
      expect(result.current.scheduledCancellationView).toMatchObject({
        accessEndDate: '15 de julho de 2026',
        accessEndProgressLabel: 'Acesso até 15 jul · não renova',
        cancellationNote:
          'Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional',
        consequenceTitle: 'O que acontece em 15 de julho',
        paidOn: '15 jun',
        percentage: 59,
        resumeNote:
          'Ao manter a assinatura, a renovação de 15 de julho volta a valer no cartão •••• 4242. Nada é cobrado agora.',
        shortResumeNote:
          'A renovação de 15 de julho volta a valer. Nada é cobrado agora.',
        planName: 'Scoops Completo',
        shouldFocusAccessEnd: false,
      })
      expect(result.current.activeView).toBeUndefined()
      expect(result.current.cancelDialog).toBeUndefined()
      expect(getBillingProfileMock).toHaveBeenCalled()
    })

    it('names the automatic Pix in both resume notes', async () => {
      mockSummaryBody(
        fakeScheduledSummary({
          paymentMethod: {
            type: PaymentMethodType.AutomaticPix,
            status: PaymentMethodStatus.Active,
          },
        }),
      )
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.scheduledCancellationView).toMatchObject({
        resumeNote:
          'Ao manter a assinatura, a renovação de 15 de julho volta a valer no Pix Automático. Nada é cobrado agora.',
        shortResumeNote:
          'A renovação de 15 de julho volta a valer no Pix Automático. Nada é cobrado agora.',
      })
    })

    it('promises no automatic debit in the resume notes of a cancelled Pix', async () => {
      mockSummaryBody(
        fakeScheduledSummary({
          paymentMethod: {
            type: PaymentMethodType.AutomaticPix,
            status: PaymentMethodStatus.Cancelled,
          },
        }),
      )
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.scheduledCancellationView).toMatchObject({
        resumeNote:
          'Ao manter a assinatura, a renovação de 15 de julho volta a valer no Pix, sem débito automático. Nada é cobrado agora.',
        shortResumeNote:
          'A renovação de 15 de julho volta a valer no Pix, sem débito automático. Nada é cobrado agora.',
      })
    })

    it.each([
      [
        'a pending Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Pending,
        true,
      ],
      [
        'an authorized Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Active,
        true,
      ],
      [
        'a cancelled Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Cancelled,
        false,
      ],
      [
        'a refused Pix',
        PaymentMethodType.AutomaticPix,
        PaymentMethodStatus.Failed,
        false,
      ],
      ['a card', PaymentMethodType.Card, PaymentMethodStatus.Active, false],
    ])(
      'tells the dialog whether %s loses a Pix authorization',
      async (_case, type, status, shouldWarnAboutPix) => {
        mockSummaryBody(
          fakeActiveSummary({ canCancel: true, paymentMethod: { type, status } }),
        )
        const { result } = renderSubscriptionPage()

        await settle()

        expect(result.current.cancelDialog?.shouldWarnAboutPix).toBe(shouldWarnAboutPix)
      },
    )

    it.each([
      ['without the cancellation', { cancellation: undefined }],
      ['without a period', { currentPeriodStartedAt: undefined }],
    ])('fails closed for a scheduled cancellation %s', async (_case, overrides) => {
      mockSummaryBody(fakeScheduledSummary(overrides))
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('error')
      expect(result.current.scheduledCancellationView).toBeUndefined()
    })

    it('announces a scheduled cancellation and asks the new view to take focus', async () => {
      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.activeView?.onCancelSubscription())

      const cancelled = fakeScheduledSummary()
      act(() => {
        result.current.cancelDialog?.onCancelled(cancelled)
        result.current.cancelDialog?.onClose()
      })
      mockSummaryBody(cancelled)
      await act(async () => result.current.handleRetry())
      await settle()

      expect(result.current.view).toBe('cancellation-scheduled')
      expect(result.current.announcement).toBe(
        'Cancelamento agendado. Seu acesso continua até 15 de julho de 2026.',
      )
      expect(result.current.scheduledCancellationView?.shouldFocusAccessEnd).toBe(true)

      act(() => result.current.scheduledCancellationView?.onAccessEndFocused())

      expect(result.current.scheduledCancellationView?.shouldFocusAccessEnd).toBe(false)
    })

    it('announces a kept subscription and focuses the next charge once it shows', async () => {
      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      const { result } = renderSubscriptionPage()
      await settle()
      const heading = attachHeading(result.current.activeView?.nextChargeHeadingRef)
      mockSummaryBody(fakeScheduledSummary())
      await act(async () => result.current.handleRetry())
      await settle()

      act(() =>
        result.current.scheduledCancellationView?.onResumed(
          'Assinatura mantida. A renovação de 15 de julho de 2026 volta a valer.',
        ),
      )
      // The scheduled view is still shown, so the focus waits.
      expect(document.activeElement).toBe(document.body)

      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      await act(async () => result.current.handleRetry())
      await settle()

      expect(result.current.view).toBe('active')
      expect(document.activeElement).toBe(heading)
      expect(result.current.announcement).toBe(
        'Assinatura mantida. A renovação de 15 de julho de 2026 volta a valer.',
      )
    })

    it('focuses Assinar agora once a resume conflict shows the block', async () => {
      const ended = fakeScheduledSummary({ status: SubscriptionStatus.Blocked })
      mockSummaryBody(ended)
      const { result } = renderSubscriptionPage()
      await settle()
      const button = document.createElement('button')
      document.body.append(button)
      const ref = result.current.blockedView?.subscribeButtonRef as {
        current: HTMLElement | null
      }
      ref.current = button
      mockSummaryBody(fakeScheduledSummary())
      await act(async () => result.current.handleRetry())
      await settle()

      act(() => result.current.scheduledCancellationView?.onResumeConflict())
      // The scheduled view is still shown, so the focus waits.
      expect(document.activeElement).toBe(document.body)

      mockSummaryBody(ended)
      await act(async () => result.current.handleRetry())
      await settle()

      expect(result.current.view).toBe('blocked')
      expect(document.activeElement).toBe(button)
    })

    it('does not reopen the dialog after the view leaves and comes back', async () => {
      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.activeView?.onCancelSubscription())

      mockSummaryBody(fakeScheduledSummary())
      await act(async () => result.current.handleRetry())
      await settle()
      mockSummaryBody(fakeActiveSummary({ canCancel: true }))
      await act(async () => result.current.handleRetry())
      await settle()

      expect(result.current.cancelDialog?.open).toBe(false)
    })

    it('says when a cancelled subscription ended instead of the trial', async () => {
      mockSummary({
        status: SubscriptionStatus.Blocked,
        cancellation: fakeScheduledSummary().cancellation,
      })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('blocked')
      expect(result.current.blockedView?.title).toBe(
        'Sua assinatura terminou em 15 de julho de 2026',
      )
    })
  })

  describe('open attempt notice', () => {
    it('describes the open card attempt in the shop timezone', async () => {
      mockSummary({ latestCheckout: fakeOpenCheckout() })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.trialView?.openCheckout).toMatchObject({
        description:
          'Você começou a assinar com cartão de crédito. O link do Asaas vale até 15:05; depois disso, nada é cobrado. Se pagar com Pix Automático, esse link deixa de valer.',
        switchIcon: 'qr-code',
        switchLabel: 'Pagar com Pix Automático',
      })
    })

    it('offers the card as the other method for an open Pix attempt', async () => {
      mockSummary({
        status: SubscriptionStatus.Blocked,
        latestCheckout: fakeOpenCheckout({
          paymentMethod: PaymentMethodType.AutomaticPix,
        }),
      })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.blockedView?.openCheckout).toMatchObject({
        description: expect.stringContaining(
          'Você começou a assinar com Pix Automático.',
        ),
        switchIcon: 'credit-card',
        switchLabel: 'Pagar com cartão de crédito',
      })
    })

    it.each([
      [
        'a cancelled attempt',
        fakeOpenCheckout({ status: BillingCheckoutStatus.Cancelled, url: undefined }),
      ],
      ['an open attempt without an address', fakeOpenCheckout({ url: undefined })],
    ])('shows no notice for %s', async (_case, latestCheckout) => {
      mockSummary({ latestCheckout })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.trialView?.openCheckout).toBeUndefined()
    })

    it('continues the open payment in the same tab at the stored address', async () => {
      mockSummary({ latestCheckout: fakeOpenCheckout() })
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.trialView?.openCheckout?.onContinue())

      expect(navigateToExternalUrlMock).toHaveBeenCalledWith(
        'https://sandbox.asaas.com/checkoutSession/show?id=abc',
      )
    })

    it('opens the summary with the other method preselected', async () => {
      mockSummary({ latestCheckout: fakeOpenCheckout() })
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.trialView?.openCheckout?.onSwitch())
      await settle()

      expect(result.current.summaryDialog).toMatchObject({
        open: true,
        initialPaymentMethod: PaymentMethodType.AutomaticPix,
      })
    })
  })

  describe('checkout dialogs', () => {
    it('keeps both dialogs closed until the Manager subscribes', async () => {
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.detailsDialog.open).toBe(false)
      expect(result.current.summaryDialog?.open).toBe(false)
    })

    it('opens the summary with the card selected and the trial while it is valid', async () => {
      const profile = mockProfile()
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.trialView?.onSubscribe())
      await settle()

      expect(result.current.summaryDialog).toMatchObject({
        open: true,
        billingProfile: profile,
        monthlyPrice: ScoopsCompletePlan.monthlyPrice,
        initialPaymentMethod: PaymentMethodType.Card,
        trialEndsAt: new Date('2026-06-16T02:00:00.000Z'),
        timeZone: 'America/Sao_Paulo',
      })
      expect(result.current.detailsDialog.open).toBe(false)
    })

    it('opens the summary of a blocked shop without a trial', async () => {
      mockSummary({ status: SubscriptionStatus.Blocked })
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.blockedView?.onSubscribe())
      await settle()

      expect(result.current.summaryDialog?.open).toBe(true)
      expect(result.current.summaryDialog?.trialEndsAt).toBeUndefined()
    })

    it('opens the first-entry dialog when the shop has no billing data', async () => {
      getBillingProfileMock.mockResolvedValue(
        new RestResponse({ statusCode: HTTP_STATUS_CODE.notFound }),
      )
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.trialView?.onSubscribe())
      await settle()

      expect(result.current.detailsDialog.open).toBe(true)
      expect(result.current.detailsDialog.billingProfile).toBeNull()
      expect(result.current.summaryDialog).toBeUndefined()
    })

    it('closes the first-entry dialog without opening the summary when cancelled', async () => {
      getBillingProfileMock.mockResolvedValue(
        new RestResponse({ statusCode: HTTP_STATUS_CODE.notFound }),
      )
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.trialView?.onSubscribe())
      await settle()

      act(() => result.current.detailsDialog.onClose())

      expect(result.current.detailsDialog.open).toBe(false)
    })

    it('moves from the first-entry dialog to the summary after saving', async () => {
      getBillingProfileMock.mockResolvedValue(
        new RestResponse({ statusCode: HTTP_STATUS_CODE.notFound }),
      )
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.trialView?.onSubscribe())
      await settle()

      const savedProfile = BillingProfileFaker.fake()
      mockProfile(savedProfile)
      queryClient.setQueryData(['billing', 'profile', 'establishment-1'], savedProfile)
      act(() => result.current.detailsDialog.onSaved(savedProfile))
      await settle()

      expect(result.current.detailsDialog.open).toBe(false)
      expect(result.current.summaryDialog).toMatchObject({
        open: true,
        billingProfile: savedProfile,
      })
    })

    it('waits for the billing data that is still loading before opening', async () => {
      let resolveProfile: (response: RestResponse<unknown>) => void = () => undefined
      getBillingProfileMock.mockReturnValue(
        new Promise((resolve) => {
          resolveProfile = resolve
        }),
      )
      const { result } = renderSubscriptionPage()
      await settle()
      expect(getBillingProfileMock).toHaveBeenCalled()

      act(() => result.current.trialView?.onSubscribe())
      expect(result.current.detailsDialog.open).toBe(false)
      expect(showErrorToastMock).not.toHaveBeenCalled()

      await act(async () => {
        resolveProfile(new RestResponse({ body: BillingProfileFaker.fake() }))
      })
      await settle()

      expect(result.current.summaryDialog?.open).toBe(true)
    })

    it('tells the Manager and reads again when the billing data cannot be loaded', async () => {
      getBillingProfileMock.mockResolvedValue(
        new RestResponse({ statusCode: 500, errorMessage: 'Falha' }),
      )
      const { result } = renderSubscriptionPage()
      await settle()
      expect(getBillingProfileMock).toHaveBeenCalledTimes(1)
      const readsBefore = getBillingProfileMock.mock.calls.length

      act(() => result.current.trialView?.onSubscribe())
      await settle()

      expect(showErrorToastMock).toHaveBeenCalledWith(
        'Não foi possível carregar seus dados de faturamento. Tente novamente.',
      )
      expect(getBillingProfileMock.mock.calls.length).toBeGreaterThan(readsBefore)
      expect(result.current.summaryDialog).toBeUndefined()
      expect(result.current.detailsDialog.open).toBe(false)
    })

    it('replaces the summary with the prefilled dialog and returns after saving', async () => {
      const profile = mockProfile()
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.trialView?.onSubscribe())
      await settle()

      act(() =>
        result.current.summaryDialog?.onEditBillingData(PaymentMethodType.AutomaticPix),
      )

      expect(result.current.summaryDialog?.open).toBe(false)
      expect(result.current.detailsDialog).toMatchObject({
        open: true,
        billingProfile: profile,
      })
      expect(readFinalFocus(result.current.summaryDialog ?? {})).toBe(false)

      act(() => result.current.detailsDialog.onSaved(profile))
      expect(readFinalFocus(result.current.detailsDialog)).toBe(false)

      expect(result.current.detailsDialog.open).toBe(false)
      expect(result.current.summaryDialog).toMatchObject({
        open: true,
        initialPaymentMethod: PaymentMethodType.AutomaticPix,
      })
    })

    it('returns to the summary with the chosen method when editing is cancelled', async () => {
      mockProfile()
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.trialView?.onSubscribe())
      await settle()
      act(() =>
        result.current.summaryDialog?.onEditBillingData(PaymentMethodType.AutomaticPix),
      )

      act(() => result.current.detailsDialog.onClose())

      expect(result.current.detailsDialog.open).toBe(false)
      expect(result.current.summaryDialog).toMatchObject({
        open: true,
        initialPaymentMethod: PaymentMethodType.AutomaticPix,
      })
      expect(readFinalFocus(result.current.detailsDialog)).toBe(false)
    })

    it('closes the summary', async () => {
      const { result } = renderSubscriptionPage()
      await settle()
      act(() => result.current.trialView?.onSubscribe())
      await settle()

      act(() => result.current.summaryDialog?.onClose())

      expect(result.current.summaryDialog?.open).toBe(false)
    })

    it.each([
      ['saving', 'onSaved'],
      ['cancelling', 'onClose'],
    ] as const)(
      'closes the editor opened from the page after %s',
      async (_action, callback) => {
        mockSummaryBody(fakeActiveSummary())
        const profile = mockProfile()
        const { result } = renderSubscriptionPage()
        await settle()

        act(() => result.current.activeView?.onEditBillingData())

        expect(result.current.detailsDialog).toMatchObject({
          open: true,
          billingProfile: profile,
        })

        act(() => {
          if (callback === 'onSaved') result.current.detailsDialog.onSaved(profile)
          else result.current.detailsDialog.onClose()
        })

        expect(result.current.detailsDialog.open).toBe(false)
        expect(result.current.summaryDialog?.open).toBe(false)
      },
    )

    it('returns focus to the control that opened the dialogs, or to Assinar agora', async () => {
      const { result } = renderSubscriptionPage()
      await settle()
      const subscribeButton = document.createElement('button')
      const opener = document.createElement('button')
      document.body.append(subscribeButton, opener)
      const subscribeButtonRef = result.current.trialView?.subscribeButtonRef
      if (subscribeButtonRef && typeof subscribeButtonRef === 'object') {
        subscribeButtonRef.current = subscribeButton
      }

      act(() => result.current.trialView?.onSubscribe())
      await settle()
      expect(readFinalFocus(result.current.summaryDialog ?? {})).toBe(subscribeButton)

      opener.focus()
      act(() => result.current.trialView?.onSubscribe())
      await settle()
      expect(readFinalFocus(result.current.summaryDialog ?? {})).toBe(opener)

      opener.remove()
      expect(readFinalFocus(result.current.summaryDialog ?? {})).toBe(subscribeButton)
      subscribeButton.remove()
    })
  })

  describe('checkout search value', () => {
    it('does not touch the address without a checkout value', async () => {
      const { result } = renderSubscriptionPage()

      await settle()

      expect(navigateToPathMock).not.toHaveBeenCalled()
      expect(result.current.checkoutReturnMessage).toBeUndefined()
    })

    it.each(['success', 'cancelled', 'expired'] as const)(
      'reads checkout=%s once and removes it from the address without a history entry',
      async (checkout) => {
        mockSearch({ checkout })
        const { result } = renderSubscriptionPage()

        await settle()

        expect(result.current.checkoutReturnMessage).toMatchObject({
          checkoutReturn: checkout,
          timeZone: 'America/Sao_Paulo',
        })
        expect(navigateToPathMock).toHaveBeenCalledTimes(1)
        expect(navigateToPathMock).toHaveBeenCalledWith(ROUTES.subscription, {
          replace: true,
        })
        expect(result.current.summaryDialog?.open).toBe(false)
      },
    )

    it('ignores an invalid value and still removes it', async () => {
      mockSearch({ checkout: 'paid' })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.checkoutReturnMessage).toBeUndefined()
      expect(navigateToPathMock).toHaveBeenCalledWith(ROUTES.subscription, {
        replace: true,
      })
      expect(result.current.summaryDialog?.open).toBe(false)
    })

    it('holds the return message back until the page can show a subscription view', async () => {
      mockSearch({ checkout: 'success' })
      const { result } = renderSubscriptionPage()

      expect(result.current.view).toBe('loading')
      expect(result.current.checkoutReturnMessage).toBeUndefined()

      await settle()

      expect(result.current.view).toBe('trial')
      expect(result.current.checkoutReturnMessage).toBeDefined()
    })

    it('shows the return message above the active subscription', async () => {
      mockSearch({ checkout: 'success' })
      mockSummaryBody(fakeActiveSummary())
      mockProfile()
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('active')
      expect(result.current.checkoutReturnMessage?.checkoutReturn).toBe('success')
    })

    it('subscribes from the return message through the same checkout flow', async () => {
      mockSearch({ checkout: 'cancelled' })
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.checkoutReturnMessage?.onSubscribe())
      await settle()

      expect(result.current.summaryDialog?.open).toBe(true)
    })

    it('dismisses the return message', async () => {
      mockSearch({ checkout: 'cancelled' })
      const { result } = renderSubscriptionPage()
      await settle()

      act(() => result.current.checkoutReturnMessage?.onDismiss())

      expect(result.current.checkoutReturnMessage).toBeUndefined()
    })

    it('opens the summary once for checkout=start on a trial shop', async () => {
      mockSearch({ checkout: 'start' })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.summaryDialog?.open).toBe(true)
      expect(result.current.checkoutReturnMessage).toBeUndefined()
      expect(navigateToPathMock).toHaveBeenCalledTimes(1)

      act(() => result.current.summaryDialog?.onClose())
      await settle(5000)

      expect(result.current.summaryDialog?.open).toBe(false)
    })

    it('opens the first-entry dialog for checkout=start when the shop has no billing data', async () => {
      getBillingProfileMock.mockResolvedValue(
        new RestResponse({ statusCode: HTTP_STATUS_CODE.notFound }),
      )
      mockSearch({ checkout: 'start' })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.detailsDialog.open).toBe(true)
    })

    it('opens nothing for checkout=start when the shop is active', async () => {
      mockSummaryBody(fakeActiveSummary())
      mockSearch({ checkout: 'start' })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('active')
      expect(result.current.summaryDialog?.open).toBe(false)
      expect(result.current.detailsDialog.open).toBe(false)
      expect(navigateToPathMock).toHaveBeenCalledWith(ROUTES.subscription, {
        replace: true,
      })
    })

    it('opens nothing for checkout=start when the summary cannot be read', async () => {
      getCurrentSubscriptionMock.mockResolvedValue(
        new RestResponse({ statusCode: 500, errorMessage: 'Falha' }),
      )
      mockSearch({ checkout: 'start' })
      const { result } = renderSubscriptionPage()

      await settle()

      expect(result.current.view).toBe('error')
      expect(result.current.detailsDialog.open).toBe(false)
    })

    it('waits for the billing data before acting on checkout=start', async () => {
      let resolveProfile: (response: RestResponse<unknown>) => void = () => undefined
      getBillingProfileMock.mockReturnValue(
        new Promise((resolve) => {
          resolveProfile = resolve
        }),
      )
      mockSearch({ checkout: 'start' })
      const { result } = renderSubscriptionPage()
      await settle()
      expect(result.current.summaryDialog).toBeUndefined()

      await act(async () => {
        resolveProfile(new RestResponse({ body: BillingProfileFaker.fake() }))
      })
      await settle()

      expect(result.current.summaryDialog?.open).toBe(true)
    })
  })
})
