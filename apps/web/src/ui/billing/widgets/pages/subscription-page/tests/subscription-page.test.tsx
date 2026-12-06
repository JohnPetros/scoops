import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/constants/routes'
import type { AnchorProps } from '@/ui/shared/widgets/components/anchor'

import { SubscriptionPage } from '..'
import { useSubscriptionPage } from '../use-subscription-page'

vi.mock('../use-subscription-page', () => ({ useSubscriptionPage: vi.fn() }))
vi.mock('@/ui/shared/widgets/components/anchor', () => ({
  Anchor: ({ children, params: _params, route, ...props }: AnchorProps) => (
    <a href={ROUTES[route]} {...props}>
      {children}
    </a>
  ),
}))

const useSubscriptionPageMock = vi.mocked(useSubscriptionPage)
const handleRetryMock = vi.fn()
const handleSubscribeMock = vi.fn()

describe('SubscriptionPage', () => {
  function fakeSubscriptionPage(
    overrides: Partial<ReturnType<typeof useSubscriptionPage>> = {},
  ): ReturnType<typeof useSubscriptionPage> {
    return {
      view: 'trial',
      statusPill: { icon: 'hourglass', label: 'Em teste até 15 de junho', tone: 'info' },
      planName: 'Scoops Completo',
      monthlyPrice: 'R$ 99,90',
      trialEndDate: '15 de junho de 2026',
      trialProgress: fakeTrialProgress(),
      blockedTitle: '',
      checkoutNotice: '',
      handleRetry: handleRetryMock,
      handleSubscribe: handleSubscribeMock,
      ...overrides,
    }
  }

  function fakeTrialProgress(
    overrides: Partial<
      NonNullable<ReturnType<typeof useSubscriptionPage>['trialProgress']>
    > = {},
  ) {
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

  function fakeBlockedPage(title: string) {
    return fakeSubscriptionPage({
      view: 'blocked',
      statusPill: { icon: 'lock', label: 'Bloqueada', tone: 'danger' },
      trialProgress: undefined,
      trialEndDate: '',
      blockedTitle: title,
    })
  }

  beforeEach(() => {
    useSubscriptionPageMock.mockReturnValue(fakeSubscriptionPage())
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
        trialProgress: undefined,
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
        trialProgress: undefined,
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
        trialProgress: undefined,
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
  })

  it('warns about the coming block when the trial is ending', () => {
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        trialProgress: fakeTrialProgress({ isEnding: true, remainingDays: '3 dias' }),
      }),
    )

    render(<SubscriptionPage />)

    expect(screen.getByText(/módulos operacionais serão bloqueados/)).toBeDefined()
    expect(screen.getByRole('button', { name: 'Assinar agora' })).toBeDefined()
  })

  it('delegates subscribing and announces the checkout notice', () => {
    const { rerender } = render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Assinar agora' }))
    useSubscriptionPageMock.mockReturnValue(
      fakeSubscriptionPage({
        checkoutNotice: 'O checkout abre em breve. Nada é cobrado agora.',
      }),
    )
    rerender(<SubscriptionPage />)

    expect(handleSubscribeMock).toHaveBeenCalledOnce()
    expect(screen.getByRole('status').textContent).toBe(
      'O checkout abre em breve. Nada é cobrado agora.',
    )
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
})
