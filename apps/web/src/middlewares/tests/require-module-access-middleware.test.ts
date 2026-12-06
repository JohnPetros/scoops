import { isRedirect } from '@tanstack/react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  BillingAccessLevel,
  BillingAccessPendingStatus,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'

import { ROUTES } from '@/constants/routes'
import { resolveBillingAccess } from '@/server/billing/resolve-billing-access'

import { AuthRouteUnavailableError } from '../auth-route-unavailable-error'
import { requireModuleAccessMiddleware } from '../require-module-access-middleware'

vi.mock('@/server/billing/resolve-billing-access', () => ({
  resolveBillingAccess: vi.fn(),
}))

const resolveBillingAccessMock = vi.mocked(resolveBillingAccess)

const BLOCKED = {
  level: BillingAccessLevel.Restricted,
  status: SubscriptionStatus.Blocked,
}

async function guard(pathname: string, searchStr = '') {
  try {
    await requireModuleAccessMiddleware({ location: { pathname, searchStr } })
  } catch (error) {
    return error
  }
}

async function redirectOptions(pathname: string, searchStr = '') {
  const error = await guard(pathname, searchStr)
  if (!isRedirect(error)) throw error
  return error.options
}

describe('requireModuleAccessMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resolveBillingAccessMock.mockResolvedValue(BLOCKED)
  })

  it('lets a fully accessible shop through', async () => {
    resolveBillingAccessMock.mockResolvedValue({
      level: BillingAccessLevel.Full,
      status: SubscriptionStatus.Trial,
    })

    await expect(guard(ROUTES.products)).resolves.toBeUndefined()
  })

  it.each([
    [ROUTES.products, 'mrp'],
    [`${ROUTES.products}/product-1/stock`, 'mrp'],
    [ROUTES.accompanimentTypes, 'mrp'],
    [ROUTES.newSale, 'pdv'],
    [ROUTES.orders, 'pdv'],
    [`${ROUTES.orders}/order-1`, 'pdv'],
    [ROUTES.salesChannels, 'pdv'],
    [ROUTES.discounts, 'pdv'],
    [ROUTES.newDiscount, 'pdv'],
    [ROUTES.app, 'analytics'],
  ])('redirects a blocked shop from %s to the %s blocked page', async (path, module) => {
    await expect(redirectOptions(path)).resolves.toMatchObject({
      to: ROUTES.blockedModule,
      search: { module, returnTo: path },
    })
  })

  it('treats the Dashboard path with a trailing slash as the analytics module', async () => {
    await expect(redirectOptions(`${ROUTES.app}/`)).resolves.toMatchObject({
      search: { module: 'analytics' },
    })
  })

  it('does not treat a path that only starts like the Dashboard as analytics', async () => {
    await expect(redirectOptions(`${ROUTES.app}-archive`)).resolves.toMatchObject({
      search: { module: undefined },
    })
  })

  it('returns to the page path without the default search of a list', async () => {
    await expect(redirectOptions(ROUTES.orders, '?page=2')).resolves.toMatchObject({
      search: { module: 'pdv', returnTo: ROUTES.orders },
    })
  })

  it.each([
    [BillingAccessLevel.Restricted, BillingAccessPendingStatus],
    [BillingAccessLevel.None, SubscriptionStatus.Deleted],
  ])('redirects a %s level with %s status', async (level, status) => {
    resolveBillingAccessMock.mockResolvedValue({ level, status })

    await expect(redirectOptions(ROUTES.products)).resolves.toMatchObject({
      to: ROUTES.blockedModule,
    })
  })

  it('redirects a signed-out visitor to login', async () => {
    resolveBillingAccessMock.mockResolvedValue(null)

    await expect(redirectOptions(ROUTES.orders)).resolves.toMatchObject({
      to: ROUTES.login,
      search: { returnTo: ROUTES.orders },
    })
  })

  it('fails closed when the access cannot be read', async () => {
    resolveBillingAccessMock.mockRejectedValue(new TypeError('fetch failed'))

    await expect(guard(ROUTES.products)).resolves.toBeInstanceOf(
      AuthRouteUnavailableError,
    )
  })
})
