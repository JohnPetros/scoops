import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/constants/routes'
import type { AnchorProps } from '@/ui/shared/widgets/components/anchor'

import { BlockedModulePage } from '..'
import { useBlockedModulePage } from '../use-blocked-module-page'

vi.mock('../use-blocked-module-page', () => ({ useBlockedModulePage: vi.fn() }))
vi.mock('@/ui/shared/widgets/components/anchor', () => ({
  Anchor: ({ children, params: _params, route, ...props }: AnchorProps) => (
    <a href={ROUTES[route]} {...props}>
      {children}
    </a>
  ),
}))

const useBlockedModulePageMock = vi.mocked(useBlockedModulePage)
const handleRetryMock = vi.fn()

describe('BlockedModulePage', () => {
  function fakeBlockedModulePage(
    overrides: Partial<ReturnType<typeof useBlockedModulePage>> = {},
  ): ReturnType<typeof useBlockedModulePage> {
    return {
      view: 'manager',
      title: 'Produtos',
      subtitle: 'Cadastre e organize os produtos da sua loja.',
      panel: {
        actions: [
          {
            icon: 'credit-card',
            label: 'Ver assinatura',
            route: 'subscription',
            variant: 'default',
          },
          {
            icon: 'user-round',
            label: 'Minha conta',
            route: 'account',
            variant: 'outline',
          },
        ],
        description: 'O teste da sua loja terminou sem pagamento confirmado.',
        footnote: 'Continuam disponíveis: Assinatura e Minha conta.',
        icon: 'lock',
        role: 'alert',
        title: 'Produtos está bloqueado',
        tone: 'danger',
      },
      panelRef: createRef<HTMLDivElement>(),
      handleRetry: handleRetryMock,
      ...overrides,
    }
  }

  function renderPage() {
    return render(<BlockedModulePage module='mrp' returnTo={ROUTES.products} />)
  }

  beforeEach(() => {
    useBlockedModulePageMock.mockReturnValue(fakeBlockedModulePage())
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('passes the module and return path to its hook', () => {
    renderPage()

    expect(useBlockedModulePageMock).toHaveBeenCalledWith({
      module: 'mrp',
      returnTo: ROUTES.products,
    })
  })

  it('passes the analytics module to its hook', () => {
    render(<BlockedModulePage module='analytics' returnTo={ROUTES.app} />)

    expect(useBlockedModulePageMock).toHaveBeenCalledWith({
      module: 'analytics',
      returnTo: ROUTES.app,
    })
  })

  it('shows the reason, the actions and what stays available in an alert', () => {
    renderPage()

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Produtos')
    expect(screen.getByRole('alert').textContent).toContain('Produtos está bloqueado')
    expect(screen.getByRole('alert').getAttribute('tabindex')).toBe('-1')
    expect(
      screen.getByRole('link', { name: 'Ver assinatura' }).getAttribute('href'),
    ).toBe(ROUTES.subscription)
    expect(screen.getByRole('link', { name: 'Minha conta' }).getAttribute('href')).toBe(
      ROUTES.account,
    )
    expect(screen.queryByRole('link', { name: 'Ir para o Dashboard' })).toBeNull()
    expect(
      screen.getByText('Continuam disponíveis: Assinatura e Minha conta.'),
    ).toBeDefined()
  })

  it('announces the preparation as a polite status without actions', () => {
    useBlockedModulePageMock.mockReturnValue(
      fakeBlockedModulePage({
        view: 'pending',
        panel: {
          actions: [],
          description: 'Isso leva só alguns instantes.',
          icon: 'loader',
          role: 'status',
          title: 'Estamos preparando seu período de teste',
          tone: 'info',
        },
      }),
    )

    renderPage()

    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite')
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('announces that the access is being checked', () => {
    useBlockedModulePageMock.mockReturnValue(
      fakeBlockedModulePage({ view: 'loading', panel: undefined }),
    )

    renderPage()

    expect(screen.getByRole('status').textContent).toContain('Verificando o acesso...')
  })

  it('offers a retry when the access cannot be checked', () => {
    useBlockedModulePageMock.mockReturnValue(
      fakeBlockedModulePage({ view: 'error', panel: undefined }),
    )

    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(screen.getByRole('alert').textContent).toContain(
      'Não foi possível verificar o acesso da loja.',
    )
    expect(handleRetryMock).toHaveBeenCalledOnce()
  })
})
