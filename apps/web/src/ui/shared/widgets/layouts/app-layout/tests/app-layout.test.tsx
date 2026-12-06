import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import { UserProfile } from '@scoops/core/identity/domain/structures'

import type { AnchorProps } from '@/ui/shared/widgets/components/anchor'
import type { NotificationDropdownProps } from '@/ui/communication/widgets/components/notification-dropdown'
import { getSidebarItems } from '@/constants/sidebar-items'
import { ROUTES } from '@/constants/routes'
import { isSidebarItemActive } from '../index'

vi.mock('@/ui/shared/widgets/components/anchor', () => ({
  Anchor: ({ children, route, ...props }: AnchorProps) => (
    <a href={ROUTES[route]} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('@/ui/shared/hooks/use-url-pathname', () => ({
  useUrlPathname: vi.fn(),
}))

vi.mock('@/ui/identity/widgets/components/global-search', () => ({
  GlobalSearch: () => <input aria-label='Buscar no Scoops' />,
}))

vi.mock('../use-app-layout', () => ({
  useAppLayout: vi.fn(),
}))

vi.mock('@/ui/billing/widgets/components/trial-banner/use-trial-banner', () => ({
  useTrialBanner: vi.fn(),
}))

vi.mock('@/ui/communication/widgets/components/notification-dropdown', () => ({
  NotificationDropdown: (_props: NotificationDropdownProps) => (
    <button type='button'>Notificações</button>
  ),
}))

vi.mock(
  '@/ui/communication/contexts/notification-shell-context/use-notification-shell-provider',
  () => ({
    useNotificationShellProvider: vi.fn(),
  }),
)

vi.mock('@/ui/communication/hooks/use-notification-realtime', () => ({
  useNotificationRealtime: vi.fn(),
}))

import { AppLayout } from '../index'
import { useAppLayout } from '../use-app-layout'
import { useTrialBanner } from '@/ui/billing/widgets/components/trial-banner/use-trial-banner'
import { useUrlPathname } from '@/ui/shared/hooks/use-url-pathname'
import { useNotificationShellProvider } from '@/ui/communication/contexts/notification-shell-context/use-notification-shell-provider'

const useAppLayoutMock = vi.mocked(useAppLayout)
const useTrialBannerMock = vi.mocked(useTrialBanner)
const useUrlPathnameMock = vi.mocked(useUrlPathname)
const useNotificationShellProviderMock = vi.mocked(useNotificationShellProvider)

describe('AppLayout', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    useTrialBannerMock.mockReturnValue({
      isVisible: false,
      remainingDaysLabel: '0 dias',
      trialEndDate: null,
    })
    useUrlPathnameMock.mockReturnValue({ pathname: ROUTES.app, search: {} })
    useAppLayoutMock.mockReturnValue({
      account: null,
      error: null,
      handleLogout: vi.fn(),
      handleMobileSidebarNavigate: vi.fn(),
      handleMobileSidebarOpenChange: vi.fn(),
      isPending: false,
      isMobileSidebarOpen: false,
      primaryItems: [],
      secondaryItems: [],
    })
    useNotificationShellProviderMock.mockReturnValue({
      account: null,
      clearSelectedNotification: vi.fn(),
      closeNotifications: vi.fn(),
      dismissNotification: vi.fn(),
      isEligible: false,
      isLeader: false,
      isNotificationsOpen: false,
      notificationChannel: null,
      onNotification: vi.fn(),
      openNotification: vi.fn(),
      openNotifications: vi.fn(),
      queuedNotifications: [],
      selectedNotification: null,
      visibleNotifications: [],
    })
  })

  it('keeps manager-only destinations out of the Operator navigation', () => {
    expect(
      getSidebarItems(UserProfile.Manager).some(
        (item) => item.route === 'accompanimentTypes',
      ),
    ).toBe(false)
    expect(
      getSidebarItems(UserProfile.Operator).some(
        (item) => item.route === 'accompanimentTypes',
      ),
    ).toBe(false)
    expect(
      getSidebarItems(UserProfile.Manager).some((item) => item.route === 'salesChannels'),
    ).toBe(true)
    expect(
      getSidebarItems(UserProfile.Manager).some((item) => item.route === 'app'),
    ).toBe(true)
    expect(
      getSidebarItems(UserProfile.Operator).some((item) => item.route === 'app'),
    ).toBe(false)
    expect(
      getSidebarItems(UserProfile.Operator).some(
        (item) => item.route === 'salesChannels',
      ),
    ).toBe(true)
    expect(
      getSidebarItems(UserProfile.Operator).some((item) => item.route === 'subscription'),
    ).toBe(false)
    expect(
      getSidebarItems(UserProfile.Operator).some((item) => item.route === 'products'),
    ).toBe(true)
    expect(
      getSidebarItems(UserProfile.Operator).some((item) => item.route === 'discounts'),
    ).toBe(true)
  })

  it('marks exact and nested routes active and normalizes trailing slashes', () => {
    const managerItems = getSidebarItems(UserProfile.Manager)
    const products = managerItems.find((item) => item.route === 'products')
    const home = managerItems.find((item) => item.route === 'app')

    expect(products && isSidebarItemActive('/products/portion-1/', products)).toBe(true)
    expect(products && isSidebarItemActive('/products-old/', products)).toBe(false)
    expect(home && isSidebarItemActive(ROUTES.app, home)).toBe(true)
    expect(home && isSidebarItemActive(`${ROUTES.app}/`, home)).toBe(true)
    expect(home && isSidebarItemActive(ROUTES.root, home)).toBe(false)
    expect(home && isSidebarItemActive(`${ROUTES.app}/nested`, home)).toBe(false)
  })

  it('exposes the current route through accessible navigation state', () => {
    const managerItems = getSidebarItems(UserProfile.Manager)
    useUrlPathnameMock.mockReturnValue({
      pathname: '/products/portion-1/',
      search: {},
    })
    useAppLayoutMock.mockReturnValue({
      account: null,
      error: null,
      handleLogout: vi.fn(),
      handleMobileSidebarNavigate: vi.fn(),
      handleMobileSidebarOpenChange: vi.fn(),
      isPending: false,
      isMobileSidebarOpen: false,
      primaryItems: managerItems,
      secondaryItems: [],
    })

    render(<AppLayout />)

    const productsLinks = screen.getAllByRole('link', { name: 'Produtos' })
    expect(
      productsLinks.some((link) => link.getAttribute('aria-current') === 'page'),
    ).toBe(true)
  })

  it.each([
    [{ module: 'mrp' }, 'Produtos'],
    [{ returnTo: '/orders/order-1?page=2' }, 'Pedidos'],
  ])('keeps the blocked module marked in the navigation: %o', (search, label) => {
    useUrlPathnameMock.mockReturnValue({ pathname: ROUTES.blockedModule, search })
    useAppLayoutMock.mockReturnValue({
      account: null,
      error: null,
      handleLogout: vi.fn(),
      handleMobileSidebarNavigate: vi.fn(),
      handleMobileSidebarOpenChange: vi.fn(),
      isPending: false,
      isMobileSidebarOpen: false,
      primaryItems: getSidebarItems(UserProfile.Manager),
      secondaryItems: [],
    })

    render(<AppLayout />)

    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.length).toBeGreaterThan(0)
    for (const link of current) expect(link.textContent).toBe(label)
  })

  it.each([
    [UserProfile.Manager, ['Geral', 'Operação', 'Comercial']],
    [UserProfile.Operator, ['Operação', 'Comercial']],
  ])('shows only the section labels with visible items for %s', (profile, labels) => {
    useAppLayoutMock.mockReturnValue({
      account: null,
      error: null,
      handleLogout: vi.fn(),
      handleMobileSidebarNavigate: vi.fn(),
      handleMobileSidebarOpenChange: vi.fn(),
      isPending: false,
      isMobileSidebarOpen: false,
      primaryItems: getSidebarItems(profile),
      secondaryItems: [],
    })

    render(<AppLayout />)

    for (const label of ['Geral', 'Operação', 'Comercial']) {
      expect(screen.queryAllByText(label).length > 0).toBe(labels.includes(label))
    }
    const sidebarCount = screen.getAllByText(labels[0]).length
    expect(screen.queryAllByRole('separator')).toHaveLength(
      (labels.length - 1) * sidebarCount,
    )
  })

  it('keeps the notification dropdown in the authenticated header composition', () => {
    render(
      <AppLayout>
        <p>Conteúdo autenticado</p>
      </AppLayout>,
    )

    expect(screen.getAllByRole('button', { name: 'Notificações' })).not.toHaveLength(0)
    expect(screen.getByText('Conteúdo autenticado')).not.toBeNull()
  })

  it('places the trial banner in flow between the header and the page content', () => {
    useTrialBannerMock.mockReturnValue({
      isVisible: true,
      remainingDaysLabel: '3 dias',
      trialEndDate: '15 de junho de 2026',
    })

    render(
      <AppLayout>
        <p>Conteúdo autenticado</p>
      </AppLayout>,
    )

    const banner = screen.getByRole('status')
    expect(banner.previousElementSibling).toBe(screen.getByRole('banner'))
    expect(banner.nextElementSibling).toBe(screen.getByRole('main'))
    expect(screen.getByRole('main').textContent).toBe('Conteúdo autenticado')
    expect(screen.getByRole('link', { name: 'Assinar agora' }).getAttribute('href')).toBe(
      ROUTES.subscription,
    )
  })

  it('leaves no banner slot content outside the reminder window', () => {
    render(<AppLayout />)

    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('banner').nextElementSibling).toBe(screen.getByRole('main'))
  })
})
