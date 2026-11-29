import { afterEach, describe, expect, it, vi } from 'vitest'

import { Route } from '@/routes/health'

type HealthHandlers = {
  GET: (context: { request: Request }) => Promise<Response>
}

function requestHealth() {
  const handlers = Route.options.server?.handlers as HealthHandlers
  return handlers.GET({ request: new Request('http://localhost/health') })
}

describe('Check Health Controller', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('answers GET /health with the web app mode and the check time', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-29T12:00:00.000Z'), toFake: ['Date'] })
    vi.stubEnv('SCOOPS_WEB_APP_MODE', 'stg')

    const response = await requestHealth()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      mode: 'stg',
      timestamp: '2026-11-29T12:00:00.000Z',
    })
  })

  it('is never cached, so every probe reaches the running web server', async () => {
    const response = await requestHealth()

    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('Content-Type')).toContain('application/json')
  })

  it('reports an unknown mode instead of failing when the mode is not set', async () => {
    vi.stubEnv('SCOOPS_WEB_APP_MODE', undefined)

    const response = await requestHealth()

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ status: 'ok', mode: 'unknown' })
  })
})
