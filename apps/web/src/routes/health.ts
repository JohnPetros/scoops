import { createFileRoute } from '@tanstack/react-router'

import { CheckHealthController } from '@/rest/controllers/health'
import { TanstackHttp } from '@/rest/tanstack/tanstack-http'

export const Route = createFileRoute('/health')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const http = TanstackHttp(request)
        const controller = CheckHealthController(process.env.SCOOPS_WEB_APP_MODE)
        const response = await controller.handle(http)

        return http.sendResponse(response)
      },
    },
  },
})
