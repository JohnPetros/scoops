import { createServerFn } from '@tanstack/react-start'

import type { BillingAccess } from '@scoops/core/billing/domain/structures'

import { BROWSER_ENV } from '@/constants'
import { ResolveBillingAccessController } from '@/rest/controllers/billing'
import { TanstackServerFunctionHttp } from '@/rest/tanstack/tanstack-server-function-http'

export const resolveBillingAccess = createServerFn({ method: 'GET' }).handler(
  async (): Promise<BillingAccess | null> => {
    const http = TanstackServerFunctionHttp()
    const controller = ResolveBillingAccessController({
      serverRestUrl: BROWSER_ENV.scoopsServerRestUrl,
      serverAppUrl: BROWSER_ENV.scoopsServerAppUrl,
      isPlaywrightBillingMockEnabled: process.env.SCOOPS_PLAYWRIGHT_MOCK_SSR_AUTH === '1',
    })
    const response = await controller.handle(http)

    return response.body as BillingAccess | null
  },
)
