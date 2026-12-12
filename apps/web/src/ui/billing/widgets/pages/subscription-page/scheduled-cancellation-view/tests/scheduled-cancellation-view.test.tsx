import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from '@scoops/core/billing/domain/structures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ASAAS_UNAVAILABLE_RESUME_MESSAGE } from '@/ui/billing/constants/billing-copy'

import { ScheduledCancellationView, type ScheduledCancellationViewProps } from '..'
import { useScheduledCancellationView } from '../use-scheduled-cancellation-view'

vi.mock('../use-scheduled-cancellation-view', () => ({
  useScheduledCancellationView: vi.fn(),
}))

const useScheduledCancellationViewMock = vi.mocked(useScheduledCancellationView)
const handleResumeMock = vi.fn()

function mockHook(
  overrides: Partial<ReturnType<typeof useScheduledCancellationView>> = {},
) {
  useScheduledCancellationViewMock.mockReturnValue({
    accessEndHeadingRef: { current: null },
    alertMessage: '',
    isResuming: false,
    handleResume: handleResumeMock,
    ...overrides,
  })
}

function renderView(overrides: Partial<ScheduledCancellationViewProps> = {}) {
  render(
    <ScheduledCancellationView
      accessEndDate='15 de julho de 2026'
      accessEndProgressLabel='Acesso até 15 jul · não renova'
      cancellationNote='Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional'
      consequenceTitle='O que acontece em 15 de julho'
      isLoadingBillingProfile={false}
      monthlyPrice='R$ 99,90'
      onAccessEndFocused={vi.fn()}
      onResumeConflict={vi.fn()}
      onResumed={vi.fn()}
      paidOn='15 jun'
      paymentMethod={{
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
        lastFourDigits: '4242',
        expirationMonth: 8,
        expirationYear: 2029,
      }}
      percentage={59}
      planName='Scoops Completo'
      resumeNote='Ao manter a assinatura, a renovação de 15 de julho volta a valer no cartão •••• 4242. Nada é cobrado agora.'
      shortResumeNote='A renovação de 15 de julho volta a valer. Nada é cobrado agora.'
      shouldFocusAccessEnd={false}
      {...overrides}
    />,
  )
}

describe('ScheduledCancellationView', () => {
  beforeEach(() => {
    mockHook()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows the plan, the cancellation line and the end of access', () => {
    renderView()

    expect(screen.getByRole('heading', { name: 'Scoops Completo' })).toBeDefined()
    expect(
      screen.getByRole('heading', { name: /ACESSO ATÉ\s*15 de julho de 2026/ }),
    ).toBeDefined()
    expect(
      screen.getByText(
        'Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional',
      ),
    ).toBeDefined()
    expect(screen.getByText('Pago em 15 jun')).toBeDefined()
    expect(screen.getByText('Acesso até 15 jul · não renova')).toBeDefined()
    expect(
      screen.getByRole('progressbar', { name: 'Progresso do período' }),
    ).toHaveProperty('value', 59)
    expect(screen.getByText(/Nenhuma nova cobrança será feita/)).toBeDefined()
    expect(screen.getByText(/volta a valer no cartão •••• 4242/)).toBeDefined()
    expect(
      screen.getByText('A renovação de 15 de julho volta a valer. Nada é cobrado agora.'),
    ).toBeDefined()
  })

  it.each([
    [
      PaymentMethodStatus.Cancelled,
      'Pix Automático – Autorização cancelada',
      'no Pix, sem débito automático',
    ],
    [PaymentMethodStatus.Active, 'Pix Automático', 'no Pix Automático'],
  ])(
    'shows the %s Pix with both resume notes and no payment hint',
    (status, title, chargeMethod) => {
      const resumeNote = `Ao manter a assinatura, a renovação de 15 de julho volta a valer ${chargeMethod}. Nada é cobrado agora.`
      const shortResumeNote = `A renovação de 15 de julho volta a valer ${chargeMethod}. Nada é cobrado agora.`

      renderView({
        paymentMethod: { type: PaymentMethodType.AutomaticPix, status },
        resumeNote,
        shortResumeNote,
      })

      expect(screen.getByText(resumeNote)).toBeDefined()
      expect(screen.getByText(shortResumeNote)).toBeDefined()
      const payment = screen.getByRole('region', { name: 'Forma de pagamento' })
      expect(within(payment).getByText(title)).toBeDefined()
      expect(within(payment).getByText('Sem cobranças agendadas')).toBeDefined()
      expect(payment.textContent).not.toContain('Pix comum')
    },
  )

  it('explains what happens on the last day, with the Dashboard blocked too', () => {
    renderView()

    const region = screen.getByRole('region', { name: 'O que acontece em 15 de julho' })
    expect(region.textContent).toContain(
      'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard ficam bloqueados.',
    )
  })

  it('offers to keep the subscription', () => {
    renderView()

    fireEvent.click(screen.getByRole('button', { name: 'Manter assinatura' }))

    expect(handleResumeMock).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('disables the action while the subscription is being kept', () => {
    mockHook({ isResuming: true })
    renderView()

    const button = screen.getByRole('button', { name: 'Mantendo…' })

    expect(button.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(button)
    expect(handleResumeMock).not.toHaveBeenCalled()
  })

  it('shows the provider failure in the panel with the action still available', () => {
    mockHook({ alertMessage: ASAAS_UNAVAILABLE_RESUME_MESSAGE })
    renderView()

    expect(screen.getByRole('alert').textContent).toContain(
      ASAAS_UNAVAILABLE_RESUME_MESSAGE,
    )
    expect(
      screen
        .getByRole('button', { name: 'Manter assinatura' })
        .getAttribute('aria-disabled'),
    ).not.toBe('true')
  })
})
