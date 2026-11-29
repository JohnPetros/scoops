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

import { resolveAuthSession } from '@/server/auth/resolve-auth-session'

const ACCOUNT = {
  id: 'account-1',
  establishmentId: 'establishment-1',
  establishmentName: 'Sorveteria Central',
  name: 'Maria',
  email: 'maria@scoops.test',
  profile: 'manager',
}
const USER = { id: 'user-1', email: 'maria@scoops.test' }
const SESSION = {
  sessionId: 'session-1',
  createdAt: '2026-11-29T10:00:00.000Z',
  expiresAt: '2026-11-30T10:00:00.000Z',
  absoluteExpiresAt: '2026-12-06T10:00:00.000Z',
}
const SESSION_COOKIE = 'scoops.session_token=token; Path=/; HttpOnly; SameSite=Lax'

function jsonResponse(body: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(JSON.stringify(body), { status, headers })
}

function stubServer(
  account: Response,
  provider: Response = jsonResponse({ session: SESSION, user: USER }),
) {
  const fetchMock = vi.fn((url: string) =>
    Promise.resolve(url.endsWith('/auth/session') ? account : provider),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function resolve() {
  return (resolveAuthSession as unknown as () => Promise<unknown>)()
}

describe('Resolve Auth Session Controller', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    browserEnv.scoopsServerAppUrl = 'https://scoops.test'
    requestHeaders.clear()
    requestHeaders.set('cookie', 'scoops.session_token=token')
    requestHeaders.set('host', 'scoops.test')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('resolves a signed-out session without calling the server when there is no cookie', async () => {
    requestHeaders.delete('cookie')
    const fetchMock = stubServer(jsonResponse({ account: ACCOUNT }))

    await expect(resolve()).resolves.toEqual({ account: null, session: null })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('resolves the account and session, forwarding the request cookie to both endpoints', async () => {
    const fetchMock = stubServer(jsonResponse({ account: ACCOUNT }))

    await expect(resolve()).resolves.toEqual({
      account: ACCOUNT,
      session: {
        ...SESSION,
        user: USER,
        createdAt: new Date(SESSION.createdAt),
        expiresAt: new Date(SESSION.expiresAt),
        absoluteExpiresAt: new Date(SESSION.absoluteExpiresAt),
      },
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://scoops.test/api/server/auth/session',
      {
        headers: { Cookie: 'scoops.session_token=token' },
      },
    )
    expect(fetchMock).toHaveBeenCalledWith('https://scoops.test/api/auth/get-session', {
      headers: { Cookie: 'scoops.session_token=token' },
    })
  })

  it('derives the absolute expiry from a legacy Better Auth session', async () => {
    stubServer(
      jsonResponse(ACCOUNT),
      jsonResponse({
        session: {
          id: 'legacy-session',
          createdAt: SESSION.createdAt,
          expiresAt: SESSION.expiresAt,
        },
        user: USER,
      }),
    )

    await expect(resolve()).resolves.toMatchObject({
      account: ACCOUNT,
      session: {
        sessionId: 'legacy-session',
        absoluteExpiresAt: new Date('2026-12-06T10:00:00.000Z'),
      },
    })
  })

  it('forwards only allowlisted session cookies from both server responses', async () => {
    const allowed = `${SESSION_COOKIE}; Secure`
    stubServer(
      jsonResponse({ account: ACCOUNT }, 200, [
        allowed,
        'other_cookie=value; Path=/; HttpOnly; SameSite=Lax; Secure',
        `${SESSION_COOKIE}; Secure; Domain=scoops.test`,
        SESSION_COOKIE,
        'scoops.session_token=token; Path=/; SameSite=Lax; Secure',
        `${SESSION_COOKIE}; Secure; Priority=High`,
      ]),
      jsonResponse({ session: SESSION, user: USER }, 200, [allowed]),
    )

    await resolve()

    expect(setResponseHeader).toHaveBeenCalledTimes(1)
    expect(setResponseHeader).toHaveBeenCalledWith('set-cookie', [allowed, allowed])
  })

  it('rejects a secure session cookie when the request host differs from the API origin', async () => {
    requestHeaders.set('host', 'evil.test')
    stubServer(jsonResponse({ account: ACCOUNT }, 200, [`${SESSION_COOKIE}; Secure`]))

    await resolve()

    expect(setResponseHeader).not.toHaveBeenCalled()
  })

  it('validates session cookie lifetimes on a loopback API origin', async () => {
    browserEnv.scoopsServerAppUrl = 'http://localhost:3336'
    const expired = 'scoops.session_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'
    const pastExpiry = `scoops.session_token=; Path=/; HttpOnly; SameSite=Lax; Expires=${new Date(0).toUTCString()}`
    stubServer(
      jsonResponse({ account: ACCOUNT }, 200, [
        SESSION_COOKIE,
        expired,
        pastExpiry,
        'scoops.session_token=; Path=/; HttpOnly; SameSite=Lax',
        `${SESSION_COOKIE}; Max-Age=soon`,
        `${SESSION_COOKIE}; Expires=never`,
        `${SESSION_COOKIE}; Secure`,
      ]),
    )

    await resolve()

    expect(setResponseHeader).toHaveBeenCalledWith('set-cookie', [
      SESSION_COOKIE,
      expired,
      pastExpiry,
    ])
  })

  it('resolves a signed-out session when the server rejects the cookie', async () => {
    stubServer(jsonResponse({ message: 'Unauthorized' }, 401))

    await expect(resolve()).resolves.toEqual({ account: null, session: null })
    expect(logWebWarning).not.toHaveBeenCalled()
  })

  it('fails and reports a provider warning when the server cannot resolve the session', async () => {
    stubServer(jsonResponse({ message: 'Unavailable' }, 503))

    await expect(resolve()).rejects.toThrow('A sessão de autenticação está indisponível.')
    expect(logWebWarning).toHaveBeenCalledWith(
      'auth.session',
      'SessionProviderError',
      'ssr',
    )
  })

  it('fails and reports the transport error class when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))

    await expect(resolve()).rejects.toThrow('fetch failed')
    expect(logWebWarning).toHaveBeenCalledWith('auth.session', 'TypeError', 'ssr')
  })

  it('rejects an account payload that is not an object', async () => {
    stubServer(jsonResponse('not-an-account'))

    await expect(resolve()).rejects.toThrow(
      'A resposta da sessão de autenticação é inválida.',
    )
  })

  describe('with the Playwright SSR auth override enabled', () => {
    beforeEach(() => {
      vi.stubEnv('SCOOPS_PLAYWRIGHT_MOCK_SSR_AUTH', '1')
    })

    function override(status: number, body: unknown = null) {
      requestHeaders.set(
        'x-scoops-playwright-auth',
        encodeURIComponent(JSON.stringify({ status, body })),
      )
    }

    it('resolves the overridden session without calling the server', async () => {
      override(200, { account: ACCOUNT })
      const fetchMock = stubServer(jsonResponse({}))

      await expect(resolve()).resolves.toEqual({ account: ACCOUNT, session: null })
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('resolves a signed-out session for an overridden 401', async () => {
      override(401)

      await expect(resolve()).resolves.toEqual({ account: null, session: null })
    })

    it('fails for an overridden server error', async () => {
      override(500)

      await expect(resolve()).rejects.toThrow(
        'A sessão de autenticação está indisponível.',
      )
    })

    it('falls back to the server when no override header is sent', async () => {
      const fetchMock = stubServer(jsonResponse({ account: ACCOUNT }))

      await resolve()

      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
  })
})
