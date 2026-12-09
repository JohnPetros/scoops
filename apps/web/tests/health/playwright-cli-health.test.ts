import { expect, test } from '../playwright'

test.describe('Playwright CLI health check', () => {
  test('loads the login page through the dev server with stable browser basics', async ({
    page,
  }) => {
    const apiOrigin = new URL(
      process.env.VITE_SCOOPS_SERVER_APP_URL ?? 'http://localhost:4444',
    ).origin
    const consoleErrors: string[] = []
    const failedRequests: string[] = []
    const sentryRequests: string[] = []
    const tracePropagationOrigins: string[] = []
    let anonymousSessionProbePending = false

    page.on('console', (message) => {
      if (message.type() === 'error') {
        if (
          anonymousSessionProbePending &&
          message.text() ===
            'Failed to load resource: the server responded with a status of 401 (Unauthorized)'
        ) {
          anonymousSessionProbePending = false
          return
        }
        consoleErrors.push(message.text())
      }
    })
    page.on('response', (response) => {
      const responseUrl = new URL(response.url())
      if (responseUrl.pathname === '/auth/session' && response.status() === 401) {
        anonymousSessionProbePending = true
      }
    })
    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.method()} ${request.url()}`)
    })
    page.on('request', (request) => {
      const requestUrl = new URL(request.url())
      const headers = request.headers()
      if (headers['sentry-trace'] || headers.baggage) {
        tracePropagationOrigins.push(requestUrl.origin)
      }
      if (/\/api\/\d+\/envelope(?:\/|$)/.test(requestUrl.pathname)) {
        sentryRequests.push(
          `${request.method()} ${requestUrl.origin}${requestUrl.pathname}`,
        )
      }
    })

    await page.setViewportSize({ width: 390, height: 844 })
    const response = await page.goto('/login')

    expect(response).not.toBeNull()
    expect(response?.status()).toBe(200)
    await expect(page).toHaveURL(/\/login(?:\/)?$/)
    await expect(page.getByRole('heading', { name: 'Entre no Scoops' })).toBeVisible()

    const emailInput = page.getByRole('textbox', { name: 'E-mail' })
    const passwordInput = page.getByRole('textbox', { name: 'Senha' })
    await expect(emailInput).toBeVisible()
    await expect(passwordInput).toBeVisible()

    await emailInput.focus()
    await page.keyboard.press('Tab')
    await expect(passwordInput).toBeFocused()


    expect(consoleErrors).toEqual([])
    expect(failedRequests).toEqual([])
    expect(sentryRequests).toEqual([])
    expect(tracePropagationOrigins.every((origin) => origin === apiOrigin)).toBe(true)
  })
})
