import { act, cleanup, renderHook } from '@testing-library/react'
import {
  BillingCheckoutStatus,
  PaymentMethodStatus,
  PaymentMethodType,
  ScoopsCompletePlan,
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useSubscriptionSummaryQuery } from '@/ui/billing/hooks/use-subscription-summary-query'

import {
  CHECKOUT_RETURN_POLL_DURATION_IN_MS,
  CHECKOUT_RETURN_POLL_INTERVAL_IN_MS,
  type UseCheckoutReturnMessageParams,
  useCheckoutReturnMessage,
} from '../use-checkout-return-message'

vi.mock('@/ui/billing/hooks/use-subscription-summary-query', () => ({
  useSubscriptionSummaryQuery: vi.fn(),
}))

const useSubscriptionSummaryQueryMock = vi.mocked(useSubscriptionSummaryQuery)
const refetchSubscriptionMock = vi.fn()
const onSubscribeMock = vi.fn()
const onDismissMock = vi.fn()

const TRIAL_SENTENCE = 'Seu teste continua valendo até 15 de junho de 2026.'

describe('useCheckoutReturnMessage', () => {
  function fakeSummary(
    overrides: Partial<SubscriptionSummary> = {},
  ): SubscriptionSummary {
    return {
      status: SubscriptionStatus.Trial,
      planCode: ScoopsCompletePlan.code,
      planName: ScoopsCompletePlan.name,
      monthlyPrice: ScoopsCompletePlan.monthlyPrice,
      trialStartedAt: new Date('2026-06-01T10:00:00.000Z'),
      trialEndsAt: new Date('2026-06-15T10:00:00.000Z'),
      trialUsedByEmail: false,
      canCancel: false,
      ...overrides,
    }
  }

  function fakeActiveSummary(
    paymentMethod: SubscriptionSummary['paymentMethod'],
  ): SubscriptionSummary {
    return fakeSummary({
      status: SubscriptionStatus.Active,
      currentPeriodStartedAt: new Date('2026-06-05T00:00:00.000Z'),
      currentPeriodEndsAt: new Date('2026-07-05T00:00:00.000Z'),
      paymentMethod,
    })
  }

  function mockSummary(subscription?: SubscriptionSummary) {
    useSubscriptionSummaryQueryMock.mockReturnValue({
      subscription,
      subscriptionError: null,
      subscriptionUpdatedAt: 0,
      isFetchingSubscription: false,
      refetchSubscription: refetchSubscriptionMock,
    })
  }

  function renderMessage(overrides: Partial<UseCheckoutReturnMessageParams> = {}) {
    return renderHook(
      (params: UseCheckoutReturnMessageParams) => useCheckoutReturnMessage(params),
      {
        initialProps: {
          checkoutReturn: 'success',
          timeZone: 'America/Sao_Paulo',
          onSubscribe: onSubscribeMock,
          onDismiss: onDismissMock,
          ...overrides,
        },
      },
    )
  }

  function lastPollingInterval() {
    return useSubscriptionSummaryQueryMock.mock.lastCall?.[0]?.refetchIntervalInMs
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-05T13:00:00.000Z'))
    mockSummary(fakeSummary())
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('shows the processing message with the trial sentence while the trial is valid', () => {
    const { result } = renderMessage()

    expect(result.current.message).toEqual({
      icon: 'loader',
      actionIcon: 'refresh',
      role: 'status',
      tone: 'info',
      title: 'Estamos processando seu pagamento',
      description: `O Asaas ainda está confirmando o pagamento. Não é preciso pagar de novo. ${TRIAL_SENTENCE}`,
      actionLabel: 'Atualizar status',
    })
    expect(result.current.dismissLabel).toBe('Dispensar mensagem')
  })

  it('leaves the trial sentence out for a blocked shop', () => {
    mockSummary(fakeSummary({ status: SubscriptionStatus.Blocked }))

    const { result } = renderMessage()

    expect(result.current.message?.description).toBe(
      'O Asaas ainda está confirmando o pagamento. Não é preciso pagar de novo.',
    )
  })

  it('leaves the trial sentence out once the trial has ended', () => {
    vi.setSystemTime(new Date('2026-06-16T13:00:00.000Z'))

    const { result } = renderMessage()

    expect(result.current.message?.description).not.toContain('Seu teste continua')
  })

  it('selects nothing until the summary is read', () => {
    mockSummary(undefined)

    const { result } = renderMessage()

    expect(result.current.message).toBeUndefined()
  })

  it.each([
    [
      'a card',
      {
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
        lastFourDigits: '4242',
      },
      'Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em 5 de julho de 2026, no cartão •••• 4242.',
    ],
    [
      'an automatic Pix',
      { type: PaymentMethodType.AutomaticPix, status: PaymentMethodStatus.Pending },
      'Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em 5 de julho de 2026, no Pix Automático.',
    ],
    [
      'a Pix with a cancelled authorization',
      { type: PaymentMethodType.AutomaticPix, status: PaymentMethodStatus.Cancelled },
      'Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em 5 de julho de 2026, no Pix, sem débito automático.',
    ],
  ])(
    'confirms the payment for %s once the subscription is active',
    (_case, paymentMethod, description) => {
      mockSummary(fakeActiveSummary(paymentMethod))

      const { result } = renderMessage()

      expect(result.current.message).toMatchObject({
        icon: 'circle-check',
        role: 'status',
        tone: 'success',
        title: 'Pagamento confirmado',
        description,
      })
      expect(result.current.message?.actionLabel).toBeUndefined()
    },
  )

  it('shows nothing for an active subscription without a period to describe', () => {
    mockSummary(fakeSummary({ status: SubscriptionStatus.Active }))

    const { result } = renderMessage()

    expect(result.current.message).toBeUndefined()
  })

  it('shows the declined message when the latest attempt was declined', () => {
    mockSummary(
      fakeSummary({
        latestCheckout: {
          status: BillingCheckoutStatus.Declined,
          paymentMethod: PaymentMethodType.Card,
          expiresAt: new Date('2026-06-05T14:00:00.000Z'),
        },
      }),
    )

    const { result } = renderMessage()

    expect(result.current.message).toMatchObject({
      icon: 'triangle-alert',
      role: 'alert',
      tone: 'danger',
      title: 'Pagamento recusado',
      actionLabel: 'Tentar novamente',
      description: `Nenhum valor foi cobrado. Confira os dados do cartão ou escolha o Pix Automático. ${TRIAL_SENTENCE}`,
    })
  })

  it('leaves the message to the pending screen while Asaas analyses the payment', () => {
    mockSummary(fakeSummary({ status: SubscriptionStatus.InitialPaymentPending }))

    const { result } = renderMessage()

    expect(result.current.message).toBeUndefined()
    expect(lastPollingInterval()).toBe(CHECKOUT_RETURN_POLL_INTERVAL_IN_MS)
  })

  it.each([
    ['cancelled', 'Pagamento não concluído', 'circle-off', 'neutral', 'Assinar agora'],
    ['expired', 'O link de pagamento expirou', 'clock', 'warning', 'Iniciar novamente'],
  ] as const)(
    'shows the %s message for a trial shop with the trial sentence',
    (checkoutReturn, title, icon, tone, actionLabel) => {
      const { result } = renderMessage({ checkoutReturn })

      expect(result.current.message).toMatchObject({
        title,
        icon,
        tone,
        actionLabel,
        role: 'status',
      })
      expect(result.current.message?.description).toContain(TRIAL_SENTENCE)
    },
  )

  it.each(['cancelled', 'expired'] as const)(
    'omits the trial sentence of the %s message for a blocked shop',
    (checkoutReturn) => {
      mockSummary(fakeSummary({ status: SubscriptionStatus.Blocked }))

      const { result } = renderMessage({ checkoutReturn })

      expect(result.current.message?.description).not.toContain('Seu teste continua')
    },
  )

  it.each(['cancelled', 'expired'] as const)(
    'shows no %s message when the shop cannot start a checkout',
    (checkoutReturn) => {
      mockSummary(
        fakeActiveSummary({
          type: PaymentMethodType.Card,
          status: PaymentMethodStatus.Active,
        }),
      )

      const { result } = renderMessage({ checkoutReturn })

      expect(result.current.message).toBeUndefined()
    },
  )

  it('polls the summary every 3 seconds and stops after 2 minutes', () => {
    const { rerender } = renderMessage()
    expect(lastPollingInterval()).toBe(3000)

    act(() => {
      vi.advanceTimersByTime(CHECKOUT_RETURN_POLL_DURATION_IN_MS - 1)
    })
    expect(lastPollingInterval()).toBe(3000)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    rerender({
      checkoutReturn: 'success',
      timeZone: 'America/Sao_Paulo',
      onSubscribe: onSubscribeMock,
      onDismiss: onDismissMock,
    })

    expect(lastPollingInterval()).toBe(false)
  })

  it('stops polling when the subscription becomes active', () => {
    renderMessage()
    expect(lastPollingInterval()).toBe(3000)

    mockSummary(
      fakeActiveSummary({
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
      }),
    )
    const { rerender } = renderMessage()
    rerender({
      checkoutReturn: 'success',
      timeZone: 'America/Sao_Paulo',
      onSubscribe: onSubscribeMock,
      onDismiss: onDismissMock,
    })

    expect(lastPollingInterval()).toBe(false)
  })

  it('stops polling when the latest attempt is declined', () => {
    mockSummary(
      fakeSummary({
        latestCheckout: {
          status: BillingCheckoutStatus.Declined,
          paymentMethod: PaymentMethodType.Card,
          expiresAt: new Date('2026-06-05T14:00:00.000Z'),
        },
      }),
    )

    renderMessage()

    expect(lastPollingInterval()).toBe(false)
  })

  it.each(['cancelled', 'expired'] as const)(
    'does not poll for the %s return',
    (checkoutReturn) => {
      renderMessage({ checkoutReturn })

      expect(lastPollingInterval()).toBe(false)
    },
  )

  it('refreshes the summary at once from the processing message', () => {
    const { result } = renderMessage()

    act(() => result.current.handleAction())

    expect(refetchSubscriptionMock).toHaveBeenCalledOnce()
    expect(onSubscribeMock).not.toHaveBeenCalled()
  })

  it.each(['cancelled', 'expired'] as const)(
    'opens the checkout from the %s message action',
    (checkoutReturn) => {
      const { result } = renderMessage({ checkoutReturn })

      act(() => result.current.handleAction())

      expect(onSubscribeMock).toHaveBeenCalledOnce()
      expect(refetchSubscriptionMock).not.toHaveBeenCalled()
    },
  )

  it('hands dismissing to the page', () => {
    const { result } = renderMessage()

    act(() => result.current.handleDismiss())

    expect(onDismissMock).toHaveBeenCalledOnce()
  })

  it('moves focus to the message when it appears', () => {
    mockSummary(undefined)
    const { result, rerender } = renderMessage()
    const element = document.createElement('section')
    element.tabIndex = -1
    document.body.append(element)
    result.current.messageRef.current = element

    mockSummary(fakeSummary())
    rerender({
      checkoutReturn: 'success',
      timeZone: 'America/Sao_Paulo',
      onSubscribe: onSubscribeMock,
      onDismiss: onDismissMock,
    })

    expect(document.activeElement).toBe(element)
    element.remove()
  })
})
