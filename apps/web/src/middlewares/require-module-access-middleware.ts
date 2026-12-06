import { isRedirect, redirect } from '@tanstack/react-router'

import { BillingAccessLevel } from '@scoops/core/billing/domain/structures'

import { getRouteModule, ROUTES } from '@/constants/routes'
import { resolveBillingAccess } from '@/server/billing/resolve-billing-access'

import { AuthRouteUnavailableError } from './auth-route-unavailable-error'
import { sanitizeReturnTo } from './sanitize-return-to'

export async function requireModuleAccessMiddleware({
  location,
}: {
  location: { pathname: string; searchStr: string }
}) {
  const returnTo = sanitizeReturnTo(`${location.pathname}${location.searchStr}`)

  try {
    const access = await resolveBillingAccess()

    if (!access) {
      throw redirect({ hash: '', to: ROUTES.login, search: { returnTo } })
    }

    if (access.level !== BillingAccessLevel.Full) {
      throw redirect({
        hash: '',
        to: ROUTES.blockedModule,
        search: {
          module: getRouteModule(location.pathname),
          returnTo: sanitizeReturnTo(location.pathname),
        },
      })
    }
  } catch (error) {
    if (isRedirect(error) || error instanceof AuthRouteUnavailableError) throw error
    throw new AuthRouteUnavailableError()
  }
}
