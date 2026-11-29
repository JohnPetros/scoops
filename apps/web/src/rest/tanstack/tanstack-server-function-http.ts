import type { Http } from '@scoops/core/shared/interfaces'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server'

type ParsedSessionCookie = {
  cookieValue: string
  attributes: Map<string, string | true>
}

const SESSION_COOKIE_NAME = 'scoops.session_token'

const ALLOWED_SESSION_COOKIE_ATTRIBUTES = new Set([
  'domain',
  'expires',
  'httponly',
  'max-age',
  'path',
  'samesite',
  'secure',
])

export const TanstackServerFunctionHttp = (): Http => {
  return {
    getHeader(key) {
      return getRequestHeader(key) ?? null
    },

    setHeader(key, value) {
      setResponseHeader(key, value)
    },

    forwardSessionCookies(setCookies, apiOrigin) {
      const requestHost = getRequestHeader('host') ?? null
      const allowlisted = setCookies.filter((value) =>
        isAllowedSessionCookie(value, apiOrigin, requestHost),
      )
      if (allowlisted.length > 0) setResponseHeader('set-cookie', allowlisted)
    },

    send(body, statusCode) {
      return new RestResponse({ body, statusCode })
    },
  }
}

export function isAllowedSessionCookie(
  value: string,
  apiOrigin: string,
  requestHost: string | null,
): boolean {
  const parsedCookie = parseSessionCookie(value)
  if (!parsedCookie || !hasRequiredSessionCookieAttributes(parsedCookie.attributes)) {
    return false
  }

  const apiUrl = new URL(apiOrigin)
  const loopback = isLoopbackHostname(apiUrl.hostname)
  if (!hasValidSessionCookieLifetime(parsedCookie.attributes)) return false

  const isExpired = isSessionCookieExpired(parsedCookie.attributes)
  if (!parsedCookie.cookieValue && !isExpired) return false

  return isAllowedForApiOrigin(parsedCookie.attributes, requestHost, apiUrl, loopback)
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
  requestHost: string | null,
  apiUrl: URL,
  loopback: boolean,
): boolean {
  const domain = attributes.get('domain')
  const isSecure = attributes.get('secure') === true

  if (loopback) {
    return domain === undefined && !isSecure
  }

  if (!isSecure || !requestHost) return false

  const requestHostname = getHostname(requestHost)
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
