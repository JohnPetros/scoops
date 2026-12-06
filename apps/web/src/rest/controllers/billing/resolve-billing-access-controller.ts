import { HTTP_STATUS_CODE } from '@scoops/core/shared/constants'
import { AppError } from '@scoops/core/shared/domain/errors'
import type { Controller, Http } from '@scoops/core/shared/interfaces'

import {
  getSafeErrorClass,
  logWebWarning,
} from '@/provision/telemetry/sentry-telemetry-provider'
import { billingAccessMapper } from '@/rest/mappers/billing'

type ResolveBillingAccessControllerConfig = {
  serverRestUrl: string
  serverAppUrl: string
  isPlaywrightBillingMockEnabled: boolean
}

const PLAYWRIGHT_BILLING_ACCESS_HEADER = 'x-scoops-playwright-billing-access'
const UNAVAILABLE_MESSAGE = 'O acesso da assinatura está indisponível.'

export const ResolveBillingAccessController = ({
  serverRestUrl,
  serverAppUrl,
  isPlaywrightBillingMockEnabled,
}: ResolveBillingAccessControllerConfig): Controller => {
  async function fetchBillingAccess(cookie: string): Promise<Response> {
    try {
      return await fetch(`${serverRestUrl}/subscriptions/access`, {
        headers: { Cookie: cookie },
      })
    } catch (error) {
      logWebWarning('rest.request', getSafeErrorClass(error), 'ssr')
      throw error
    }
  }

  function readPlaywrightOverride(http: Http) {
    const encoded = http.getHeader(PLAYWRIGHT_BILLING_ACCESS_HEADER)
    if (!encoded) return undefined

    return JSON.parse(decodeURIComponent(encoded)) as { status: number; body: unknown }
  }

  function resolvePlaywrightAccess(override: { status: number; body: unknown }) {
    if (override.status === HTTP_STATUS_CODE.unauthorized) return null
    if (override.status !== HTTP_STATUS_CODE.ok) throw new AppError(UNAVAILABLE_MESSAGE)

    return billingAccessMapper(override.body)
  }

  return {
    async handle(http) {
      if (isPlaywrightBillingMockEnabled) {
        const override = readPlaywrightOverride(http)
        if (override) return http.send(resolvePlaywrightAccess(override))
      }

      const cookie = http.getHeader('cookie')
      if (!cookie) return http.send(null)

      const response = await fetchBillingAccess(cookie)

      http.forwardSessionCookies(response.headers.getSetCookie(), serverAppUrl)

      if (response.status === HTTP_STATUS_CODE.unauthorized) return http.send(null)
      if (!response.ok) {
        logWebWarning('rest.request', 'Error', 'ssr')
        throw new AppError(UNAVAILABLE_MESSAGE)
      }

      return http.send(billingAccessMapper(await response.json()))
    },
  }
}
