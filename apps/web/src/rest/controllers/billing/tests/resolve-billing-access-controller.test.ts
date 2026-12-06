import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { browserEnv, requestHeaders, setResponseHeader, logWebWarning } = vi.hoisted(
  () => ({
    browserEnv: {
      scoopsServerAppUrl: 'https://scoops.test',
      scoopsServerRestUrl: 'https://scoops.test/api/server',
    },
    requestHeaders: new Map<string, string>(),
    setResponseHeader: vi.fn(),
    logWebWarning: vi.fn(),
  }),
)

vi.mock('@/constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/constants')>()),
  BROWSER_ENV: browserEnv,
}))

vi.mock('@/provision/telemetry/sentry-telemetry-provider', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/provision/telemetry/sentry-telemetry-provider')
  >()),
  logWebWarning,
}))

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({ handler: <Handler>(handler: Handler) => handler }),
}))

vi.mock('@tanstack/react-start/server', () => ({
  getRequestHeader: (name: string) => requestHeaders.get(name),
  setResponseHeader,
}))

import { resolveBillingAccess } from '@/server/billing/resolve-billing-access'

const ACCESS = { level: 'full', status: 'trial' }
const SESSION_COOKIE =
  'scoops.session_token=token; Path=/; HttpOnly; SameSite=Lax; Secure'

function jsonResponse(body: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(JSON.stringify(body), { status, headers })
}

function stubServer(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function resolve() {
  return (resolveBillingAccess as unknown as () => Promise<unknown>)()
}

function override(status: number, body: unknown = null) {
  requestHeaders.set(
    'x-scoops-playwright-billing-access',
    encodeURIComponent(JSON.stringify({ status, body })),
  )
}

describe('Resolve Billing Access Controller', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('SCOOPS_PLAYWRIGHT_MOCK_SSR_AUTH', '')
    requestHeaders.clear()
    requestHeaders.set('cookie', 'scoops.session_token=token')
    requestHeaders.set('host', 'scoops.test')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('reads the access of the signed-in shop, forwarding the request cookie', async () => {
    const fetchMock = stubServer(jsonResponse(ACCESS))

    await expect(resolve()).resolves.toEqual(ACCESS)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://scoops.test/api/server/subscriptions/access',
      { headers: { Cookie: 'scoops.session_token=token' } },
    )
  })

  it('forwards the session cookie renewed by the server', async () => {
    stubServer(jsonResponse(ACCESS, 200, [SESSION_COOKIE, 'other=value; Path=/']))

    await resolve()

    expect(setResponseHeader).toHaveBeenCalledWith('set-cookie', [SESSION_COOKIE])
  })

  it('resolves no access without calling the server when there is no cookie', async () => {
    requestHeaders.delete('cookie')
    const fetchMock = stubServer(jsonResponse(ACCESS))

    await expect(resolve()).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('resolves no access when the server rejects the cookie', async () => {
    stubServer(jsonResponse({ message: 'Unauthorized' }, 401))

    await expect(resolve()).resolves.toBeNull()
    expect(logWebWarning).not.toHaveBeenCalled()
  })

  it('fails and reports a warning when the server cannot read the access', async () => {
    stubServer(jsonResponse({ message: 'Unavailable' }, 503))

    await expect(resolve()).rejects.toThrow('O acesso da assinatura está indisponível.')
    expect(logWebWarning).toHaveBeenCalledWith('rest.request', 'Error', 'ssr')
  })

  it('fails and reports the transport error class when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))

    await expect(resolve()).rejects.toThrow('fetch failed')
    expect(logWebWarning).toHaveBeenCalledWith('rest.request', 'TypeError', 'ssr')
  })

  it('rejects a payload that is not a billing access', async () => {
    stubServer(jsonResponse({ level: 'everything', status: 'trial' }))

    await expect(resolve()).rejects.toThrow('A resposta de acesso é inválida.')
  })

  it('ignores the Playwright override when the mock is disabled', async () => {
    override(200, { level: 'restricted', status: 'blocked' })
    const fetchMock = stubServer(jsonResponse(ACCESS))

    await expect(resolve()).resolves.toEqual(ACCESS)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  describe('with the Playwright SSR override enabled', () => {
    beforeEach(() => {
      vi.stubEnv('SCOOPS_PLAYWRIGHT_MOCK_SSR_AUTH', '1')
    })

    it('resolves the overridden access without calling the server', async () => {
      override(200, { level: 'restricted', status: 'pending' })
      const fetchMock = stubServer(jsonResponse(ACCESS))

      await expect(resolve()).resolves.toEqual({
        level: 'restricted',
        status: 'pending',
      })
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('resolves no access for an overridden 401', async () => {
      override(401)

      await expect(resolve()).resolves.toBeNull()
    })

    it('fails for an overridden server error', async () => {
      override(500)

      await expect(resolve()).rejects.toThrow('O acesso da assinatura está indisponível.')
    })

    it('falls back to the server when no override header is sent', async () => {
      const fetchMock = stubServer(jsonResponse(ACCESS))

      await expect(resolve()).resolves.toEqual(ACCESS)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })
})
