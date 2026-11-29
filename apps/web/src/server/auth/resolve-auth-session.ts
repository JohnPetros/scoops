import { createServerFn } from '@tanstack/react-start'

import { BROWSER_ENV } from '@/constants'
import { ResolveAuthSessionController } from '@/rest/controllers/auth'
import { TanstackServerFunctionHttp } from '@/rest/tanstack/tanstack-server-function-http'
import type { AuthSessionResolution } from '@/server/auth/auth-session-resolution'

export type { AuthSessionResolution }

export const resolveAuthSession = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthSessionResolution> => {
    const http = TanstackServerFunctionHttp()
    const controller = ResolveAuthSessionController({
      serverRestUrl: BROWSER_ENV.scoopsServerRestUrl,
      serverAppUrl: BROWSER_ENV.scoopsServerAppUrl,
      isPlaywrightAuthMockEnabled: process.env.SCOOPS_PLAYWRIGHT_MOCK_SSR_AUTH === '1',
    })
    const response = await controller.handle(http)

    return response.body as AuthSessionResolution
  },
)
