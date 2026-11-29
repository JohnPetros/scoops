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

type SessionCookieValidationContext = {
  apiOrigin: string
  requestHost?: string
}

type ParsedSessionCookie = {
  cookieValue: string
  attributes: Map<string, string | true>
}

const SESSION_COOKIE_NAME = 'scoops.session_token'
const PLAYWRIGHT_AUTH_HEADER = 'x-scoops-playwright-auth'
const SIGNED_OUT: AuthSessionResolution = { account: null, session: null }

const ALLOWED_SESSION_COOKIE_ATTRIBUTES = new Set([
  'domain',
  'expires',
  'httponly',
  'max-age',
  'path',
  'samesite',
  'secure',
])

export const ResolveAuthSessionController = ({
  serverRestUrl,
  serverAppUrl,
  isPlaywrightAuthMockEnabled,
}: ResolveAuthSessionControllerConfig): Controller => {
  return {
    async handle(http) {
      if (isPlaywrightAuthMockEnabled) {
        const testResolution = resolvePlaywrightAuthSession(http)
        if (testResolution) return http.send(testResolution)
      }

      const cookie = http.getHeader('cookie')
      if (!cookie) return http.send(SIGNED_OUT)

      const [accountResponse, providerResponse] = await fetchAuthSession(
        serverRestUrl,
        serverAppUrl,
        cookie,
      )

      forwardSessionCookies(http, [accountResponse, providerResponse], {
        apiOrigin: serverAppUrl,
        requestHost: http.getHeader('host') ?? undefined,
      })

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

async function fetchAuthSession(
  serverRestUrl: string,
  serverAppUrl: string,
  cookie: string,
): Promise<[Response, Response]> {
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

function forwardSessionCookies(
  http: Http,
  responses: Response[],
  context: SessionCookieValidationContext,
): void {
  const allowlisted = responses.flatMap((response) =>
    response.headers
      .getSetCookie()
      .filter((value) => isAllowedSessionCookie(value, context)),
  )
  if (allowlisted.length > 0) http.setHeader('set-cookie', allowlisted)
}

function isAllowedSessionCookie(
  value: string,
  context: SessionCookieValidationContext,
): boolean {
  const parsedCookie = parseSessionCookie(value)
  if (!parsedCookie || !hasRequiredSessionCookieAttributes(parsedCookie.attributes)) {
    return false
  }

  const apiUrl = new URL(context.apiOrigin)
  const loopback = isLoopbackHostname(apiUrl.hostname)
  if (!hasValidSessionCookieLifetime(parsedCookie.attributes)) return false

  const isExpired = isSessionCookieExpired(parsedCookie.attributes)
  if (!parsedCookie.cookieValue && !isExpired) return false

  return isAllowedForApiOrigin(parsedCookie.attributes, context, apiUrl, loopback)
}

function parseSessionCookie(value: string): ParsedSessionCookie | null {
  const parts = value.split(';').map((part) => part.trim())
  const [nameValue, ...attributeParts] = parts
  const separator = nameValue?.indexOf('=') ?? -1
  if (separator <= 0 || nameValue.slice(0, separator) !== SESSION_COOKIE_NAME) {
    return null
  }

  const attributes = parseSessionCookieAttributes(attributeParts)
  if (!attributes) return null

  return { cookieValue: nameValue.slice(separator + 1), attributes }
}

function parseSessionCookieAttributes(
  attributeParts: string[],
): Map<string, string | true> | null {
  const attributes = new Map<string, string | true>()
  for (const part of attributeParts) {
    if (!addSessionCookieAttribute(part, attributes)) return null
  }

  return attributes
}

function addSessionCookieAttribute(
  part: string,
  attributes: Map<string, string | true>,
): boolean {
  if (!part) return false

  const attributeSeparator = part.indexOf('=')
  const name = (
    attributeSeparator === -1 ? part : part.slice(0, attributeSeparator)
  ).toLowerCase()
  if (attributes.has(name) || !ALLOWED_SESSION_COOKIE_ATTRIBUTES.has(name)) return false

  const attributeValue =
    attributeSeparator === -1 ? true : part.slice(attributeSeparator + 1)
  attributes.set(name, attributeValue)
  return true
}

function hasRequiredSessionCookieAttributes(
  attributes: Map<string, string | true>,
): boolean {
  if (
    attributes.get('path') !== '/' ||
    attributes.get('httponly') !== true ||
    attributes.get('samesite') !== 'Lax'
  ) {
    return false
  }

  return true
}

function hasValidSessionCookieLifetime(attributes: Map<string, string | true>): boolean {
  const expires = attributes.get('expires')
  const maxAge = attributes.get('max-age')
  if (
    (expires !== undefined &&
      (typeof expires !== 'string' || Number.isNaN(Date.parse(expires)))) ||
    (maxAge !== undefined && (typeof maxAge !== 'string' || !/^-?\d+$/.test(maxAge)))
  ) {
    return false
  }

  return true
}

function isSessionCookieExpired(attributes: Map<string, string | true>): boolean {
  const expires = attributes.get('expires')
  const maxAge = attributes.get('max-age')
  return (
    maxAge === '0' || (typeof expires === 'string' && Date.parse(expires) <= Date.now())
  )
}

function isAllowedForApiOrigin(
  attributes: Map<string, string | true>,
  context: SessionCookieValidationContext,
  apiUrl: URL,
  loopback: boolean,
): boolean {
  const domain = attributes.get('domain')
  const isSecure = attributes.get('secure') === true

  if (loopback) {
    return domain === undefined && !isSecure
  }

  if (!isSecure || !context.requestHost) return false

  const requestHostname = getHostname(context.requestHost)
  if (!requestHostname) return false

  return domain === undefined && requestHostname === apiUrl.hostname
}

function isLoopbackHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
}

function getHostname(host: string): string | null {
  try {
    return new URL(`http://${host}`).hostname.toLowerCase()
  } catch {
    return null
  }
}
