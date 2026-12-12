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
import { UserProfile } from '@scoops/core/identity/domain/structures'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import { type BlockedModule, ROUTES } from '@/constants/routes'
import { RestContext } from '@/ui/shared/contexts/rest-context'
import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useNavigation } from '@/ui/shared/hooks/use-navigation'

import { useBlockedModulePage } from '../use-blocked-module-page'

vi.mock('@/ui/shared/hooks/use-auth-context', () => ({ useAuthContext: vi.fn() }))
vi.mock('@/ui/shared/hooks/use-navigation', () => ({ useNavigation: vi.fn() }))

const useAuthContextMock = vi.mocked(useAuthContext)
const useNavigationMock = vi.mocked(useNavigation)
const navigateToPathMock = vi.fn()
const getAccessMock = vi.fn()
const getCurrentSubscriptionMock = vi.fn()
const getEstablishmentSettingsMock = vi.fn()

describe('useBlockedModulePage', () => {
  function renderBlockedModulePage(module: BlockedModule = 'mrp', returnTo?: string) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const value = {
      billingService: {
        getAccess: getAccessMock,
        getCurrentSubscription: getCurrentSubscriptionMock,
      },
      identityService: { getEstablishmentSettings: getEstablishmentSettingsMock },
    }

    return renderHook(() => useBlockedModulePage({ module, returnTo }), {
      wrapper: ({ children }: PropsWithChildren) =>
        createElement(
          RestContext.Provider,
          { value: value as never },
          createElement(QueryClientProvider, { client: queryClient }, children),
        ),
    })
  }

  function mockProfile(profile?: UserProfile) {
    useAuthContextMock.mockReturnValue({
      account: profile ? { establishmentId: 'establishment-1', profile } : null,
      retryLocalAccess: vi.fn(),
    } as never)
  }

  function accessResponse(
    status: SubscriptionStatus | typeof BillingAccessPendingStatus,
  ) {
    const level =
      status === SubscriptionStatus.Trial
        ? BillingAccessLevel.Full
        : BillingAccessLevel.Restricted

    return new RestResponse({ body: { level, status } })
  }

  function mockSummary(overrides: Partial<SubscriptionSummary> = {}) {
    getCurrentSubscriptionMock.mockResolvedValue(
      new RestResponse({
        body: {
          status: SubscriptionStatus.Blocked,
          planCode: ScoopsCompletePlan.code,
          planName: ScoopsCompletePlan.name,
          monthlyPrice: ScoopsCompletePlan.monthlyPrice,
          trialStartedAt: new Date('2026-06-02T02:00:00.000Z'),
          trialEndsAt: new Date('2026-06-16T02:00:00.000Z'),
          trialUsedByEmail: false,
          canCancel: false,
          ...overrides,
        },
      }),
    )
  }

  function failure() {
    return new RestResponse({ statusCode: 500, errorMessage: 'Falha' })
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
    mockProfile(UserProfile.Manager)
    useNavigationMock.mockReturnValue({
      navigateTo: vi.fn(),
      navigateToPath: navigateToPathMock,
    })
    getAccessMock.mockResolvedValue(accessResponse(SubscriptionStatus.Blocked))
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

  it('gives a Manager the trial end date and the way to subscribe', async () => {
    const { result } = renderBlockedModulePage()
    expect(result.current.view).toBe('loading')
    expect(result.current.panel).toBeUndefined()

    await settle()

    expect(result.current.view).toBe('manager')
    expect(result.current.title).toBe('Produtos')
    expect(result.current.subtitle).toBe('Cadastre e organize os produtos da sua loja.')
    expect(result.current.panel).toMatchObject({
      role: 'alert',
      title: 'Produtos está bloqueado',
      description:
        'O teste da sua loja terminou em 15 de junho de 2026 sem pagamento confirmado. Assine o Scoops Completo para voltar a usar Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard. Seus dados continuam guardados.',
      footnote: 'Continuam disponíveis: Assinatura e Minha conta.',
    })
    expect(result.current.panel?.actions.map(({ route }) => route)).toEqual([
      'subscription',
      'account',
    ])
    expect(navigateToPathMock).not.toHaveBeenCalled()
  })

  it('tells a Manager when a cancelled subscription ended, not the trial', async () => {
    mockSummary({
      cancellation: {
        requestedAt: new Date('2026-07-02T15:00:00.000Z'),
        requestedByName: 'Carlo Mendes',
        accessEndsAt: new Date('2026-07-16T03:00:00.000Z'),
      },
    })
    const { result } = renderBlockedModulePage('pdv')

    await settle()

    expect(result.current.view).toBe('manager')
    expect(result.current.panel?.description).toBe(
      'A assinatura da sua loja terminou em 15 de julho de 2026 após o cancelamento. Assine o Scoops Completo para voltar a usar Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard. Seus dados continuam guardados.',
    )
    // The date follows the Asaas calendar, so the shop's timezone is not needed.
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
    await act(async () => result.current.handleRetry())
    await settle()
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
  })

  it('keeps the trial wording while a payment is pending after a cancellation', async () => {
    mockSummary({
      status: SubscriptionStatus.InitialPaymentPending,
      cancellation: {
        requestedAt: new Date('2026-07-02T15:00:00.000Z'),
        requestedByName: 'Carlo Mendes',
        accessEndsAt: new Date('2026-07-16T03:00:00.000Z'),
      },
    })
    const { result } = renderBlockedModulePage('pdv')

    await settle()

    expect(result.current.view).toBe('manager')
    expect(result.current.panel?.description).toMatch(/^O teste da sua loja terminou em /)
    expect(result.current.panel?.description).not.toContain('cancelamento')
    // The trial end is a dated sentence, so the shop's timezone is read.
    expect(getEstablishmentSettingsMock).toHaveBeenCalled()
  })

  it('titles the page after the Dashboard when the analytics module is blocked', async () => {
    const { result } = renderBlockedModulePage('analytics', '/dashboard')

    await settle()

    expect(result.current.title).toBe('Dashboard')
    expect(result.current.subtitle).toBe('Acompanhe as vendas e o estoque da sua loja.')
    expect(result.current.panel).toMatchObject({
      role: 'alert',
      title: 'Dashboard está bloqueado',
    })
    expect(navigateToPathMock).not.toHaveBeenCalled()
  })

  it('gives a Manager the email-used sentence without reading the timezone', async () => {
    mockSummary({
      trialStartedAt: undefined,
      trialEndsAt: undefined,
      trialUsedByEmail: true,
    })
    const { result } = renderBlockedModulePage()

    await settle()

    expect(result.current.panel?.description).toBe(
      'Este e-mail já usou o período de teste. Assine para liberar a loja. Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard estão bloqueados. Seus dados continuam guardados.',
    )
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()
  })

  it('omits the date when a Manager summary has no trial', async () => {
    mockSummary({ trialStartedAt: undefined, trialEndsAt: undefined })
    const { result } = renderBlockedModulePage()

    await settle()

    expect(result.current.panel?.description).toContain(
      'O teste da sua loja terminou sem pagamento confirmado.',
    )
  })

  it('blocks a Manager and an Operator at the none level instead of loading forever', async () => {
    getAccessMock.mockResolvedValue(
      new RestResponse({
        body: { level: BillingAccessLevel.None, status: SubscriptionStatus.Deleted },
      }),
    )
    mockSummary({ status: SubscriptionStatus.Deleted })
    const manager = renderBlockedModulePage()

    await settle()

    expect(manager.result.current.view).toBe('manager')
    expect(manager.result.current.panel).toMatchObject({
      role: 'alert',
      title: 'Produtos está bloqueado',
    })
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(1)
    cleanup()

    mockProfile(UserProfile.Operator)
    const operator = renderBlockedModulePage()

    await settle()

    expect(operator.result.current.view).toBe('operator')
    expect(operator.result.current.panel?.title).toBe('Produtos está bloqueado')
    expect(getCurrentSubscriptionMock).toHaveBeenCalledTimes(1)
  })

  it('gives no reason from a summary cached while the trial was preparing', async () => {
    mockSummary({
      status: BillingAccessPendingStatus,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    })
    const { result } = renderBlockedModulePage()

    await settle()

    expect(result.current.view).toBe('loading')
    expect(result.current.panel).toBeUndefined()

    mockSummary({
      trialStartedAt: undefined,
      trialEndsAt: undefined,
      trialUsedByEmail: true,
    })
    await act(async () => result.current.handleRetry())
    await settle()

    expect(result.current.view).toBe('manager')
    expect(result.current.panel?.description).toContain(
      'Este e-mail já usou o período de teste.',
    )
  })

  it('asks an Operator to find a Manager and reads nothing but access', async () => {
    mockProfile(UserProfile.Operator)
    const { result } = renderBlockedModulePage('pdv')

    await settle()

    expect(result.current.view).toBe('operator')
    expect(result.current.panel?.title).toBe('Pedidos está bloqueado')
    expect(result.current.panel?.description).toContain(
      'Peça a um gerente para regularizar a assinatura.',
    )
    expect(result.current.panel?.actions.map(({ route }) => route)).toEqual(['account'])
    expect(result.current.panel?.footnote).toBeUndefined()
    expect(getCurrentSubscriptionMock).not.toHaveBeenCalled()
    expect(getEstablishmentSettingsMock).not.toHaveBeenCalled()

    getAccessMock.mockResolvedValue(failure())
    await act(async () => result.current.handleRetry())
    await settle()
    expect(result.current.view).toBe('operator')
    expect(getCurrentSubscriptionMock).not.toHaveBeenCalled()
  })

  it('waits for the account before choosing a view', async () => {
    mockProfile(undefined)
    const { result } = renderBlockedModulePage()

    await settle()

    expect(result.current.view).toBe('loading')
  })

  it.each([
    [UserProfile.Manager, ['account']],
    [UserProfile.Operator, []],
  ])('describes the preparation for a %s', async (profile, routes) => {
    mockProfile(profile)
    getAccessMock.mockResolvedValue(accessResponse(BillingAccessPendingStatus))
    const { result } = renderBlockedModulePage('pdv')

    await settle()

    expect(result.current.view).toBe('pending')
    expect(result.current.panel).toMatchObject({
      role: 'status',
      title: 'Estamos preparando seu período de teste',
      description:
        'Isso leva só alguns instantes. Esta página se atualiza sozinha e Pedidos abre assim que os 14 dias do Scoops Completo estiverem liberados.',
    })
    expect(result.current.panel?.actions.map(({ route }) => route)).toEqual(routes)
    expect(getCurrentSubscriptionMock).not.toHaveBeenCalled()
  })

  it('polls while preparing and returns to the original page once', async () => {
    getAccessMock.mockResolvedValue(accessResponse(BillingAccessPendingStatus))
    renderBlockedModulePage('mrp', '/products/product-1')
    await settle()
    await settle(3000)
    expect(getAccessMock).toHaveBeenCalledTimes(2)
    expect(navigateToPathMock).not.toHaveBeenCalled()

    getAccessMock.mockResolvedValue(accessResponse(SubscriptionStatus.Trial))
    await settle(3000)
    await settle(9000)

    expect(navigateToPathMock).toHaveBeenCalledOnce()
    expect(navigateToPathMock).toHaveBeenCalledWith('/products/product-1', {
      replace: true,
    })
    expect(getAccessMock).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['mrp', ROUTES.products],
    ['pdv', ROUTES.orders],
  ] as const)(
    'returns to the %s entry page without a return path',
    async (module, path) => {
      getAccessMock.mockResolvedValue(accessResponse(SubscriptionStatus.Trial))
      const { result } = renderBlockedModulePage(module)

      await settle()

      expect(result.current.view).toBe('loading')
      expect(navigateToPathMock).toHaveBeenCalledWith(path, { replace: true })
    },
  )

  it('recovers from a failed access read on retry', async () => {
    getAccessMock.mockResolvedValueOnce(failure())
    const { result } = renderBlockedModulePage()
    await settle()
    expect(result.current.view).toBe('error')

    await act(async () => result.current.handleRetry())
    await settle()

    expect(result.current.view).toBe('manager')
  })

  it.each([
    ['summary', getCurrentSubscriptionMock],
    ['timezone', getEstablishmentSettingsMock],
  ])('recovers from a failed %s read on retry', async (_read, readMock) => {
    readMock.mockResolvedValueOnce(failure())
    const { result } = renderBlockedModulePage()
    await settle()
    expect(result.current.view).toBe('error')

    await act(async () => result.current.handleRetry())
    await settle()

    expect(result.current.view).toBe('manager')
  })

  it('moves focus to the panel on arrival', async () => {
    getAccessMock.mockResolvedValue(accessResponse(BillingAccessPendingStatus))
    const { result } = renderBlockedModulePage()
    const panel = document.createElement('div')
    const focusSpy = vi.spyOn(panel, 'focus')
    result.current.panelRef.current = panel

    await settle()

    expect(focusSpy).toHaveBeenCalledOnce()
  })
})
