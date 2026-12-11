import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from '@scoops/core/billing/domain/structures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/constants/routes'
import type { BillingDetailsDialogProps } from '@/ui/billing/widgets/components/billing-details-dialog'
import type { CancelSubscriptionDialogProps } from '@/ui/billing/widgets/components/cancel-subscription-dialog'
import type { CheckoutSummaryDialogProps } from '@/ui/billing/widgets/components/checkout-summary-dialog'
import type { AnchorProps } from '@/ui/shared/widgets/components/anchor'

import { SubscriptionPage } from '..'
import type { ActiveViewProps } from '../active-view'
import type { CheckoutReturnMessageProps } from '../checkout-return-message'
import type { OpenCheckoutNoticeProps } from '../open-checkout-notice'
import type { PendingPaymentViewProps } from '../pending-payment-view'
import type { ScheduledCancellationViewProps } from '../scheduled-cancellation-view'
import { useScheduledCancellationView } from '../scheduled-cancellation-view/use-scheduled-cancellation-view'
import type { TrialProgressProps } from '../trial-progress'
import type { TrialViewProps } from '../trial-view'
import { useSubscriptionPage } from '../use-subscription-page'

vi.mock('../use-subscription-page', () => ({ useSubscriptionPage: vi.fn() }))
vi.mock('../scheduled-cancellation-view/use-scheduled-cancellation-view', () => ({
  useScheduledCancellationView: vi.fn(),
}))
vi.mock('@/ui/billing/widgets/components/cancel-subscription-dialog', () => ({
  CancelSubscriptionDialog: ({ open, onClose }: CancelSubscriptionDialogProps) =>
    open ? (
      <div aria-label='Cancelar assinatura?' role='dialog'>
        <button onClick={onClose} type='button'>
          Fechar cancelamento
        </button>
      </div>
    ) : null,
}))
vi.mock('@/ui/shared/widgets/components/anchor', () => ({
  Anchor: ({
    children,
    params: _params,
    route,
    search: _search,
    ...props
  }: AnchorProps) => (
    <a href={ROUTES[route]} {...props}>
      {children}
    </a>
  ),
}))
vi.mock('@/ui/billing/widgets/components/billing-details-dialog', () => ({
  BillingDetailsDialog: ({
    billingProfile,
    open,
    onClose,
    onSaved,
  }: BillingDetailsDialogProps) =>
    open ? (
      <div aria-label='Dados de faturamento' role='dialog'>
        <p>
          {billingProfile ? `Editando ${billingProfile.holderName}` : 'Primeira entrada'}
        </p>
        <button onClick={onClose} type='button'>
          Fechar detalhes
        </button>
        <button onClick={() => onSaved(BillingProfileFaker.fake())} type='button'>
          Salvar detalhes
        </button>
      </div>
    ) : null,
}))
vi.mock('@/ui/billing/widgets/components/checkout-summary-dialog', () => ({
  CheckoutSummaryDialog: ({
    initialPaymentMethod,
    open,
    trialEndsAt,
    onClose,
    onEditBillingData,
  }: CheckoutSummaryDialogProps) =>
    open ? (
      <div aria-label='Confirme sua assinatura' role='dialog'>
        <p>Método {initialPaymentMethod}</p>
        <p>{trialEndsAt ? 'Com teste' : 'Sem teste'}</p>
        <button onClick={onClose} type='button'>
          Fechar resumo
        </button>
        <button
          onClick={() => onEditBillingData(PaymentMethodType.AutomaticPix)}
          type='button'
        >
          Editar dados
        </button>
      </div>
    ) : null,
}))
vi.mock('../checkout-return-message', () => ({
  CheckoutReturnMessage: ({
    checkoutReturn,
    onDismiss,
    onSubscribe,
    timeZone,
  }: CheckoutReturnMessageProps) => (
    <section aria-label='Mensagem de retorno'>
      <p>{`Retorno ${checkoutReturn} em ${timeZone}`}</p>
      <button onClick={onSubscribe} type='button'>
        Assinar pelo retorno
      </button>
      <button onClick={onDismiss} type='button'>
        Dispensar retorno
      </button>
    </section>
  ),
}))

const useSubscriptionPageMock = vi.mocked(useSubscriptionPage)
const handleRetryMock = vi.fn()
const handleSubscribeMock = vi.fn()
const handleRefreshStatusMock = vi.fn()
const handleEditBillingDataMock = vi.fn()
const handleDismissCheckoutReturnMock = vi.fn()
const openCheckoutContinueMock = vi.fn()
const openCheckoutSwitchMock = vi.fn()
const detailsCloseMock = vi.fn()
const detailsSavedMock = vi.fn()
const summaryCloseMock = vi.fn()
const summaryEditMock = vi.fn()
const cancelSubscriptionMock = vi.fn()
const cancelDialogCloseMock = vi.fn()
const resumeMock = vi.fn()
const useScheduledCancellationViewMock = vi.mocked(useScheduledCancellationView)

type SubscriptionPageResult = ReturnType<typeof useSubscriptionPage>

describe('SubscriptionPage', () => {
  function fakeSubscriptionPage(
    overrides: Partial<SubscriptionPageResult> = {},
  ): SubscriptionPageResult {
    return {
      view: 'trial',
      announcement: undefined,
      statusPill: { icon: 'hourglass', label: 'Em teste até 15 de junho', tone: 'info' },
      checkoutReturnMessage: undefined,
      trialView: fakeTrialView(),
      blockedView: undefined,
      pendingPaymentView: undefined,
      activeView: undefined,
      scheduledCancellationView: undefined,
      cancelDialog: undefined,
      detailsDialog: {
        open: false,
        billingProfile: null,
        onSaved: detailsSavedMock,
        onClose: detailsCloseMock,
      },
      summaryDialog: undefined,
      handleRetry: handleRetryMock,
      ...overrides,
    }
  }

  function fakeTrialView(overrides: Partial<TrialViewProps> = {}): TrialViewProps {
    return {
      endDate: '15 de junho de 2026',
      monthlyPrice: 'R$ 99,90',
      planName: 'Scoops Completo',
      progress: fakeTrialProgress(),
      onSubscribe: handleSubscribeMock,
      ...overrides,
    }
  }

  function fakeTrialProgress(overrides: Partial<TrialProgressProps> = {}) {
    return {
      startDay: '1 jun',
      endDay: '15 jun',
      isEnding: false,
      percentage: 29,
      remainingDays: '10 dias',
      remainingDaysSuffix: 'restantes',
      ...overrides,
    }
  }

  function fakeBillingProfileProps() {
    return {
      billingProfile: BillingProfileFaker.fake({
        holderName: 'Gelato do Bairro LTDA',
        billingEmail: 'financeiro@gelatodobairro.com.br',
      }),
      isLoadingBillingProfile: false,
      monthlyPrice: 'R$ 99,90',
      planName: 'Scoops Completo',
      onEditBillingData: handleEditBillingDataMock,
    }
  }

  function fakeBlockedPage(title: string, openCheckout?: OpenCheckoutNoticeProps) {
    return fakeSubscriptionPage({
      view: 'blocked',
      statusPill: { icon: 'lock', label: 'Bloqueada', tone: 'danger' },
      trialView: undefined,
      blockedView: {
        monthlyPrice: 'R$ 99,90',
        openCheckout,
        planName: 'Scoops Completo',
        title,
        onSubscribe: handleSubscribeMock,
      },
    })
  }

  function fakeCheckoutReturnMessage(
    checkoutReturn: CheckoutReturnMessageProps['checkoutReturn'],
  ): CheckoutReturnMessageProps {
    return {
      checkoutReturn,
      timeZone: 'America/Sao_Paulo',
      onSubscribe: handleSubscribeMock,
      onDismiss: handleDismissCheckoutReturnMock,
    }
  }

  function fakeOpenCheckoutNotice(): OpenCheckoutNoticeProps {
    return {
      description:
        'Você começou a assinar com cartão de crédito. O link do Asaas vale até 15:05; depois disso, nada é cobrado. Se pagar com Pix Automático, esse link deixa de valer.',
      switchIcon: 'qr-code',
      switchLabel: 'Pagar com Pix Automático',
      onContinue: openCheckoutContinueMock,
      onSwitch: openCheckoutSwitchMock,
    }
  }

  function fakePendingPage(
    overrides: Partial<PendingPaymentViewProps> = {},
    pageOverrides: Partial<SubscriptionPageResult> = {},
  ) {
    return fakeSubscriptionPage({
      view: 'pending-payment',
      statusPill: { icon: 'hourglass', label: 'Aguardando confirmação', tone: 'info' },
      trialView: undefined,
      pendingPaymentView: {
        accessTitle: 'Acesso completo mantido',
        accessDescription:
          'Enquanto o Asaas analisa, a loja segue liberada até o fim do teste, em 15 de junho de 2026.',
        bannerDescription:
          'O pagamento de R$ 99,90 no cartão de crédito foi feito e passa por uma análise de segurança. A assinatura fica ativa assim que o Asaas confirmar. Não pague de novo.',
        lastCheckedLabel: 'Consultado às 14:32',
        paymentMethodType: PaymentMethodType.Card,
        trialProgress: fakeTrialProgress(),
        ...fakeBillingProfileProps(),
        onRefresh: handleRefreshStatusMock,
        ...overrides,
      },
      ...pageOverrides,
    })
  }

  function fakeActivePage(
    paymentMethod: ActiveViewProps['paymentMethod'],
    nextChargeDetail: string,
    canCancel = false,
    renewalLabel = 'Renovação automática',
  ) {
    return fakeSubscriptionPage({
      view: 'active',
      announcement: '',
      statusPill: { icon: 'circle-check', label: 'Assinatura ativa', tone: 'success' },
      trialView: undefined,
      activeView: {
        nextChargeDate: '5 de julho de 2026',
        nextChargeDetail,
        paidOn: '5 jun',
        paymentMethod,
        percentage: 12,
        renewalLabel,
        renewsOn: '5 jul',
        canCancel,
        onCancelSubscription: cancelSubscriptionMock,
        ...fakeBillingProfileProps(),
      },
    })
  }

  function fakeScheduledPage(overrides: Partial<ScheduledCancellationViewProps> = {}) {
    const { onEditBillingData: _onEdit, ...billing } = fakeBillingProfileProps()

    return fakeSubscriptionPage({
      view: 'cancellation-scheduled',
      announcement: '',
      statusPill: {
        icon: 'calendar-x',
        label: 'Cancelamento agendado',
        tone: 'warning',
      },
      trialView: undefined,
      scheduledCancellationView: {
        ...billing,
        accessEndDate: '15 de julho de 2026',
        accessEndProgressLabel: 'Acesso até 15 jul · não renova',
        cancellationNote:
          'Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional',
        consequenceTitle: 'O que acontece em 15 de julho',
        paidOn: '15 jun',
        paymentMethod: {
          type: PaymentMethodType.Card,
          status: PaymentMethodStatus.Active,
          lastFourDigits: '4242',
          expirationMonth: 8,
          expirationYear: 2029,
        },
        percentage: 59,
        resumeNote:
          'Ao manter a assinatura, a renovação de 15 de julho volta a valer no cartão •••• 4242. Nada é cobrado agora.',
        shortResumeNote:
          'A renovação de 15 de julho volta a valer. Nada é cobrado agora.',
        shouldFocusAccessEnd: false,
        onAccessEndFocused: vi.fn(),
        onResumeConflict: vi.fn(),
        onResumed: vi.fn(),
        ...overrides,
      },
    })
  }

  beforeEach(() => {
    useSubscriptionPageMock.mockReturnValue(fakeSubscriptionPage())
    useScheduledCancellationViewMock.mockReturnValue({
      accessEndHeadingRef: { current: null },
      alertMessage: '',
      isResuming: false,
      handleResume: resumeMock,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('announces that the subscription is loading', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        view: 'loading',
        statusPill: undefined,
        trialView: undefined,
      }),
    )

    render(<SubscriptionPage />)

    expect(screen.getByRole('status').textContent).toContain('Carregando assinatura...')
    expect(screen.queryByRole('button', { name: 'Assinar agora' })).toBeNull()
  })

  it('offers a retry when the subscription cannot be loaded', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        view: 'error',
        statusPill: undefined,
        trialView: undefined,
      }),
    )

    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(screen.getByRole('alert').textContent).toContain(
      'Não foi possível carregar a assinatura.',
    )
    expect(handleRetryMock).toHaveBeenCalledOnce()
  })

  it('announces the preparation with a way to the account', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        view: 'preparing',
        statusPill: { icon: 'loader', label: 'Preparando teste', tone: 'info' },
        trialView: undefined,
      }),
    )

    render(<SubscriptionPage />)

    expect(screen.getByRole('status').textContent).toContain(
      'Estamos preparando seu período de teste',
    )
    expect(screen.getByRole('link', { name: 'Minha conta' }).getAttribute('href')).toBe(
      ROUTES.account,
    )
    expect(screen.queryByRole('link', { name: 'Ir para o Dashboard' })).toBeNull()
    expect(screen.getByText('Preparando teste')).toBeDefined()
  })

  it('shows the trial plan, price, dates and progress without billing cards', () => {
    render(<SubscriptionPage />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Assinatura')
    expect(screen.getByText('Em teste até 15 de junho')).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Scoops Completo' })).toBeDefined()
    expect(screen.getByText('R$ 99,90')).toBeDefined()
    expect(screen.getByText(/sem taxa de adesão, cancelamento/)).toBeDefined()
    expect(screen.getByText('15 de junho de 2026')).toBeDefined()
    expect(screen.getByText('Nada é cobrado até você assinar.')).toBeDefined()
    expect(
      screen.getByRole('progressbar', { name: 'Progresso do teste' }),
    ).toHaveProperty('value', 29)
    expect(screen.queryByText('Forma de pagamento')).toBeNull()
    expect(screen.queryByText('Histórico de cobranças')).toBeNull()
    expect(
      screen.queryByRole('region', { name: 'Você tem um pagamento em aberto' }),
    ).toBeNull()
  })

  it('warns about the coming block when the trial is ending', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        trialView: fakeTrialView({
          progress: fakeTrialProgress({ isEnding: true, remainingDays: '3 dias' }),
        }),
      }),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText(/módulos operacionais serão bloqueados/)).toBeDefined()
    expect(screen.getByRole('button', { name: 'Assinar agora' })).toBeDefined()
  })

  it('delegates subscribing to the page without announcing a placeholder notice', () => {
    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Assinar agora' }))

    expect(handleSubscribeMock).toHaveBeenCalledOnce()
    expect(screen.queryByText(/O checkout abre em breve/)).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('explains why a shop is blocked and what stays available', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeBlockedPage('O teste terminou em 15 de junho de 2026 sem pagamento confirmado'),
    )

    render(<SubscriptionPage />)

    expect(screen.getByRole('alert').textContent).toContain(
      'O teste terminou em 15 de junho de 2026 sem pagamento confirmado',
    )
    expect(screen.getByRole('alert').textContent).toContain(
      'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard estão bloqueados. Seus dados continuam guardados.',
    )
    expect(screen.getByText('PLANO DISPONÍVEL')).toBeDefined()
    expect(screen.getByText('R$ 99,90')).toBeDefined()
    expect(screen.getByText('Continuam disponíveis: Minha conta.')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Assinar agora' }))
    expect(handleSubscribeMock).toHaveBeenCalledOnce()
  })

  it.each([
    [
      'trial',
      () =>
        fakeSubscriptionPage({
          trialView: fakeTrialView({ openCheckout: fakeOpenCheckoutNotice() }),
        }),
    ],
    [
      'blocked',
      () =>
        fakeBlockedPage(
          'O teste terminou sem pagamento confirmado',
          fakeOpenCheckoutNotice(),
        ),
    ],
  ])(
    'shows the open-attempt notice and hides Assinar agora on the %s view',
    (_view, fakePage) => {
      useSubscriptionPageMock.mockReturnValue(fakePage())

      render(<SubscriptionPage />)
      const notice = screen.getByRole('region', {
        name: 'Você tem um pagamento em aberto',
      })

      expect(notice.textContent).toContain(
        'Você começou a assinar com cartão de crédito. O link do Asaas vale até 15:05; depois disso, nada é cobrado. Se pagar com Pix Automático, esse link deixa de valer.',
      )
      expect(screen.queryByRole('button', { name: 'Assinar agora' })).toBeNull()
      fireEvent.click(within(notice).getByRole('button', { name: 'Continuar pagamento' }))
      fireEvent.click(
        within(notice).getByRole('button', { name: 'Pagar com Pix Automático' }),
      )
      expect(openCheckoutContinueMock).toHaveBeenCalledOnce()
      expect(openCheckoutSwitchMock).toHaveBeenCalledOnce()
      expect(handleSubscribeMock).not.toHaveBeenCalled()
    },
  )

  it('shows the pending screen with the kept access for a trial shop', () => {
    useSubscriptionPageMock.mockReturnValue(fakePendingPage())

    render(<SubscriptionPage />)

    expect(screen.getByText('Aguardando confirmação')).toBeDefined()
    const banner = screen.getByRole('status')
    expect(banner.textContent).toContain('O Asaas está analisando seu pagamento')
    expect(banner.textContent).toContain('O pagamento de R$ 99,90 no cartão de crédito')
    expect(banner.textContent).toContain('Não pague de novo.')
    expect(banner.textContent).toContain('Consultado às 14:32')
    expect(screen.getByText('Acesso completo mantido')).toBeDefined()
    expect(
      screen.getByRole('progressbar', { name: 'Progresso do teste' }),
    ).toHaveProperty('value', 29)
    const paymentCard = screen.getByRole('region', { name: 'Forma de pagamento' })
    expect(paymentCard.textContent).toContain('Cartão de crédito')
    expect(paymentCard.textContent).toContain('Em análise')
    const billingCard = screen.getByRole('region', { name: 'Dados de faturamento' })
    expect(billingCard.textContent).toContain('Gelato do Bairro LTDA')
    expect(screen.queryByRole('button', { name: 'Assinar agora' })).toBeNull()
    expect(
      screen.queryByRole('region', { name: 'Você tem um pagamento em aberto' }),
    ).toBeNull()
  })

  it('shows the pending screen for a shop that came from blocked without trial progress', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakePendingPage({
        accessTitle: 'Acesso liberado após a confirmação',
        accessDescription:
          'A loja continua bloqueada até o Asaas confirmar. Com a confirmação, todos os módulos voltam a abrir.',
        bannerDescription:
          'O pagamento de R$ 99,90 no Pix Automático foi feito e passa por uma análise de segurança. A assinatura fica ativa assim que o Asaas confirmar. Não pague de novo.',
        lastCheckedLabel: 'Consultado às 14:32',
        paymentMethodType: PaymentMethodType.AutomaticPix,
        trialProgress: undefined,
      }),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText('Acesso liberado após a confirmação')).toBeDefined()
    expect(
      screen.getByText(/A loja continua bloqueada até o Asaas confirmar/),
    ).toBeDefined()
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(
      screen.getByRole('region', { name: 'Forma de pagamento' }).textContent,
    ).toContain('Pix Automático')
  })

  it('refreshes the status and edits the billing data from the pending screen', () => {
    useSubscriptionPageMock.mockReturnValue(fakePendingPage())

    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar status' }))
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))

    expect(handleRefreshStatusMock).toHaveBeenCalledOnce()
    expect(handleEditBillingDataMock).toHaveBeenCalledOnce()
  })

  it('shows the active card subscription with its period, next charge and card', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        {
          type: PaymentMethodType.Card,
          status: PaymentMethodStatus.Active,
          lastFourDigits: '4242',
          expirationMonth: 8,
          expirationYear: 2029,
        },
        'R$ 99,90 no cartão •••• 4242',
      ),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText('Assinatura ativa')).toBeDefined()
    expect(screen.getByText('Pago em 5 jun')).toBeDefined()
    expect(screen.getByText('Renova em 5 jul')).toBeDefined()
    expect(
      screen.getByRole('progressbar', { name: 'Progresso do período' }),
    ).toHaveProperty('value', 12)
    expect(screen.getByText('PRÓXIMA COBRANÇA')).toBeDefined()
    expect(screen.getByText('5 de julho de 2026')).toBeDefined()
    expect(screen.getByText('R$ 99,90 no cartão •••• 4242')).toBeDefined()
    expect(screen.getByText('Renovação automática')).toBeDefined()
    const paymentCard = screen.getByRole('region', { name: 'Forma de pagamento' })
    expect(paymentCard.textContent).toContain('Cartão de crédito •••• 4242')
    expect(paymentCard.textContent).toContain('Válido até 08/29')
    expect(screen.queryByText('Mensal · impostos inclusos')).toBeNull()
  })

  it.each([
    [
      'an authorized Pix',
      PaymentMethodStatus.Active,
      'Débito mensal autorizado no app do banco.',
      null,
    ],
    [
      'a Pix with a pending authorization',
      PaymentMethodStatus.Pending,
      'Pix Automático – Autorização pendente',
      'Autorize o Pix Automático no app do banco ao pagar a próxima mensalidade. Sem isso, ela chega como Pix comum.',
    ],
  ])('shows the active subscription paid by %s', (_case, status, text, hint) => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        { type: PaymentMethodType.AutomaticPix, status },
        'R$ 99,90 no Pix Automático',
      ),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText('R$ 99,90 no Pix Automático')).toBeDefined()
    expect(screen.getByText('Renovação automática')).toBeDefined()
    const paymentCard = screen.getByRole('region', { name: 'Forma de pagamento' })
    expect(paymentCard.textContent).toContain(text)
    if (hint) expect(paymentCard.textContent).toContain(hint)
  })

  it('promises no automatic debit once the Pix authorization is cancelled', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        {
          type: PaymentMethodType.AutomaticPix,
          status: PaymentMethodStatus.Cancelled,
        },
        'R$ 99,90 no Pix, sem débito automático',
        true,
        'Pagamento por Pix a cada mês',
      ),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText('R$ 99,90 no Pix, sem débito automático')).toBeDefined()
    expect(screen.getByText('Pagamento por Pix a cada mês')).toBeDefined()
    const paymentCard = screen.getByRole('region', { name: 'Forma de pagamento' })
    expect(paymentCard.textContent).toContain('Pix Automático – Autorização cancelada')
    expect(paymentCard.textContent).toContain(
      'As próximas mensalidades chegam por e-mail como Pix comum, para pagar a cada mês.',
    )
    expect(screen.queryByText('Renovação automática')).toBeNull()
    expect(screen.queryByText(/Autorize o Pix Automático/)).toBeNull()
  })

  it.each([
    [
      PaymentMethodStatus.Cancelled,
      'Pix Automático – Autorização cancelada',
      'no Pix, sem débito automático',
    ],
    [PaymentMethodStatus.Active, 'Pix Automático', 'no Pix Automático'],
  ])(
    'shows the scheduled cancellation of a %s Pix with its charge method',
    (status, title, chargeMethod) => {
      const resumeNote = `Ao manter a assinatura, a renovação de 15 de julho volta a valer ${chargeMethod}. Nada é cobrado agora.`
      const shortResumeNote = `A renovação de 15 de julho volta a valer ${chargeMethod}. Nada é cobrado agora.`
      useSubscriptionPageMock.mockReturnValue(
        fakeScheduledPage({
          paymentMethod: { type: PaymentMethodType.AutomaticPix, status },
          resumeNote,
          shortResumeNote,
        }),
      )

      render(<SubscriptionPage />)

      expect(screen.getByText(resumeNote)).toBeDefined()
      expect(screen.getByText(shortResumeNote)).toBeDefined()
      const paymentCard = screen.getByRole('region', { name: 'Forma de pagamento' })
      expect(within(paymentCard).getByText(title)).toBeDefined()
      expect(paymentCard.textContent).not.toContain('Pix comum')
    },
  )

  it('does not offer the actions and tables that other deliveries own on the active screen', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
      ),
    )

    render(<SubscriptionPage />)

    for (const label of ['Alterar', 'Mudar para Fiscal']) {
      expect(screen.queryByRole('button', { name: label })).toBeNull()
    }
    expect(screen.queryByText('Histórico de cobranças')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Assinar agora' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(handleEditBillingDataMock).toHaveBeenCalledOnce()
  })

  it('offers Cancelar assinatura in the panel and after the cards when allowed', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
        true,
      ),
    )

    render(<SubscriptionPage />)

    // jsdom applies no breakpoints, so both placements are present.
    const [panelAction, pageAction] = screen.getAllByRole('button', {
      name: 'Cancelar assinatura',
    })
    const billingCard = screen.getByRole('region', { name: 'Dados de faturamento' })
    expect(billingCard.compareDocumentPosition(panelAction)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    )
    expect(billingCard.compareDocumentPosition(pageAction)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(
      screen.getByRole('heading', { name: /PRÓXIMA COBRANÇA\s*5 de julho de 2026/ }),
    ).toBeDefined()
    fireEvent.click(panelAction)
    fireEvent.click(pageAction)
    expect(cancelSubscriptionMock).toHaveBeenCalledTimes(2)
  })

  it('shows no cancel action when the subscription cannot be cancelled', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
      ),
    )

    render(<SubscriptionPage />)

    expect(screen.queryByRole('button', { name: 'Cancelar assinatura' })).toBeNull()
  })

  it('renders the cancel dialog that the page opens', () => {
    useSubscriptionPageMock.mockReturnValue({
      ...fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
        true,
      ),
      cancelDialog: {
        open: true,
        currentPeriodEndsAt: new Date('2026-07-05T00:00:00.000Z'),
        shouldWarnAboutPix: false,
        onCancelled: vi.fn(),
        onClose: cancelDialogCloseMock,
      },
    })

    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Fechar cancelamento' }))

    expect(cancelDialogCloseMock).toHaveBeenCalledOnce()
  })

  it('shows the scheduled cancellation with no way to change or cancel the plan', () => {
    useSubscriptionPageMock.mockReturnValue(fakeScheduledPage())

    render(<SubscriptionPage />)

    expect(screen.getByText('Cancelamento agendado')).toBeDefined()
    expect(
      screen.getByText(
        'Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional',
      ),
    ).toBeDefined()
    expect(screen.getByText('Acesso até 15 jul · não renova')).toBeDefined()
    expect(
      screen.getByRole('region', { name: 'Forma de pagamento' }).textContent,
    ).toContain('sem cobranças agendadas')
    expect(screen.getByRole('region', { name: 'Dados de faturamento' })).toBeDefined()
    expect(
      screen.getByRole('region', { name: 'O que acontece em 15 de julho' }),
    ).toBeDefined()
    for (const label of ['Alterar', 'Editar', 'Cancelar assinatura']) {
      expect(screen.queryByRole('button', { name: label })).toBeNull()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Manter assinatura' }))
    expect(resumeMock).toHaveBeenCalledOnce()
  })

  it('keeps one polite status region while the view changes under it', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
      ),
    )
    const { rerender } = render(<SubscriptionPage />)
    const region = screen.getByRole('status')
    expect(region.getAttribute('aria-live')).toBe('polite')

    useSubscriptionPageMock.mockReturnValue({
      ...fakeScheduledPage(),
      announcement: 'Cancelamento agendado. Seu acesso continua até 15 de julho de 2026.',
    })
    rerender(<SubscriptionPage />)

    expect(screen.getByRole('status')).toBe(region)
    expect(region.textContent).toBe(
      'Cancelamento agendado. Seu acesso continua até 15 de julho de 2026.',
    )
  })

  it('holds the billing data card back while it loads and when it is missing', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakePendingPage({ billingProfile: undefined, isLoadingBillingProfile: true }),
    )

    const { rerender } = render(<SubscriptionPage />)
    expect(screen.queryByRole('region', { name: 'Dados de faturamento' })).toBeNull()
    expect(screen.getByText('Carregando dados de faturamento...')).toBeDefined()

    useSubscriptionPageMock.mockReturnValue(
      fakePendingPage({ billingProfile: null, isLoadingBillingProfile: false }),
    )
    rerender(<SubscriptionPage />)

    expect(screen.queryByRole('region', { name: 'Dados de faturamento' })).toBeNull()
    expect(screen.queryByText('Carregando dados de faturamento...')).toBeNull()
  })

  it('shows a checkout return message with its context and delegates its actions', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        checkoutReturnMessage: fakeCheckoutReturnMessage('cancelled'),
      }),
    )

    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Assinar pelo retorno' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar retorno' }))

    expect(screen.getByText('Retorno cancelled em America/Sao_Paulo')).toBeDefined()
    expect(handleSubscribeMock).toHaveBeenCalledOnce()
    expect(handleDismissCheckoutReturnMock).toHaveBeenCalledOnce()
  })

  it('shows no return message when the page has none', () => {
    render(<SubscriptionPage />)

    expect(screen.queryByLabelText('Mensagem de retorno')).toBeNull()
  })

  it('shows a return message above the pending screen', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakePendingPage(
        {},
        { checkoutReturnMessage: fakeCheckoutReturnMessage('success') },
      ),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText('Retorno success em America/Sao_Paulo')).toBeDefined()
    expect(screen.getByText('Aguardando confirmação')).toBeDefined()
  })

  it('opens the Billing Details dialog for the first entry', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        detailsDialog: {
          open: true,
          billingProfile: null,
          onSaved: detailsSavedMock,
          onClose: detailsCloseMock,
        },
      }),
    )

    render(<SubscriptionPage />)
    const dialog = screen.getByRole('dialog', { name: 'Dados de faturamento' })
    expect(within(dialog).getByText('Primeira entrada')).toBeDefined()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar detalhes' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar detalhes' }))

    expect(detailsSavedMock).toHaveBeenCalledOnce()
    expect(detailsCloseMock).toHaveBeenCalledOnce()
  })

  it('opens the Billing Details dialog prefilled to edit saved data', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
      ),
    )
    const { rerender } = render(<SubscriptionPage />)
    useSubscriptionPageMock.mockReturnValue({
      ...fakeActivePage(
        { type: PaymentMethodType.Card, status: PaymentMethodStatus.Active },
        'R$ 99,90 no cartão',
      ),
      detailsDialog: {
        open: true,
        billingProfile: BillingProfileFaker.fake({
          holderName: 'Sorveteria Central Ltda',
        }),
        onSaved: detailsSavedMock,
        onClose: detailsCloseMock,
      },
    })
    rerender(<SubscriptionPage />)

    expect(screen.getByText('Editando Sorveteria Central Ltda')).toBeDefined()
  })

  it('opens the checkout summary with the chosen method and returns to editing', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        summaryDialog: {
          open: true,
          billingProfile: BillingProfileFaker.fake(),
          monthlyPrice: 99.9,
          initialPaymentMethod: PaymentMethodType.AutomaticPix,
          trialEndsAt: new Date('2026-06-15T10:00:00.000Z'),
          timeZone: 'America/Sao_Paulo',
          onEditBillingData: summaryEditMock,
          onClose: summaryCloseMock,
        },
      }),
    )

    render(<SubscriptionPage />)
    const dialog = screen.getByRole('dialog', { name: 'Confirme sua assinatura' })
    expect(within(dialog).getByText('Método automatic-pix')).toBeDefined()
    expect(within(dialog).getByText('Com teste')).toBeDefined()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Editar dados' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar resumo' }))

    expect(summaryEditMock).toHaveBeenCalledWith(PaymentMethodType.AutomaticPix)
    expect(summaryCloseMock).toHaveBeenCalledOnce()
  })

  it('keeps both dialogs closed by default', () => {
    render(<SubscriptionPage />)

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
