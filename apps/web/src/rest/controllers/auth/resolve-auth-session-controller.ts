import type { Controller, Http } from '@scoops/core/shared/interfaces'

import {
  getSafeErrorClass,
  logWebWarning,
} from '@/provision/telemetry/sentry-telemetry-provider'
import {
  type AuthSessionResolution,
  normalizeAuthSessionResolution,
  normalizeBetterAuthSession,
} from '@/server/auth/auth-session-resolution'

type ResolveAuthSessionControllerConfig = {
  serverRestUrl: string
  serverAppUrl: string
  isPlaywrightAuthMockEnabled: boolean
}

const PLAYWRIGHT_AUTH_HEADER = 'x-scoops-playwright-auth'
const SIGNED_OUT: AuthSessionResolution = { account: null, session: null }

export const ResolveAuthSessionController = ({
  serverRestUrl,
  serverAppUrl,
  isPlaywrightAuthMockEnabled,
}: ResolveAuthSessionControllerConfig): Controller => {
  async function fetchAuthSession(cookie: string): Promise<[Response, Response]> {
    const requestOptions = { headers: { Cookie: cookie } }

    try {
      return await Promise.all([
        fetch(`${serverRestUrl}/auth/session`, requestOptions),
        fetch(`${serverAppUrl}/api/auth/get-session`, requestOptions),
      ])
    } catch (error) {
      logWebWarning('auth.session', getSafeErrorClass(error), 'ssr')
      throw error
    }
  }

  function resolvePlaywrightAuthSession(http: Http): AuthSessionResolution | null {
    const encoded = http.getHeader(PLAYWRIGHT_AUTH_HEADER)
    if (!encoded) return null

    const override = JSON.parse(decodeURIComponent(encoded)) as {
      status: number
      body: unknown
    }

    if (override.status === 401) return SIGNED_OUT
    if (override.status !== 200) {
      throw new Error('A sessão de autenticação está indisponível.')
    }

    return normalizeAuthSessionResolution(override.body)
  }

  return {
    async handle(http) {
      if (isPlaywrightAuthMockEnabled) {
        const testResolution = resolvePlaywrightAuthSession(http)
        if (testResolution) return http.send(testResolution)
      }

      const cookie = http.getHeader('cookie')
      if (!cookie) return http.send(SIGNED_OUT)

      const [accountResponse, providerResponse] = await fetchAuthSession(cookie)

      http.forwardSessionCookies(
        [accountResponse, providerResponse].flatMap((response) =>
          response.headers.getSetCookie(),
        ),
        serverAppUrl,
      )

      if (accountResponse.status === 401 || providerResponse.status === 401) {
        return http.send(SIGNED_OUT)
      }
      if (!accountResponse.ok || !providerResponse.ok) {
        logWebWarning('auth.session', 'SessionProviderError', 'ssr')
        throw new Error('A sessão de autenticação está indisponível.')
      }

      return http.send({
        account: normalizeAuthSessionResolution(await accountResponse.json()).account,
        session: normalizeBetterAuthSession(await providerResponse.json()),
      })
    },
  }
}
