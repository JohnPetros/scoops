import type { Http } from '@scoops/core/shared/interfaces'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

type TanstackHttp = Http & {
  sendResponse(response: RestResponse): Response
}

// Adapts a TanStack Start server route to the core Http contract, so a web
// controller never depends on the framework that serves it.
export const TanstackHttp = (): TanstackHttp => {
  const responseHeaders: Record<string, string> = {}

  return {
    setHeader(key, value) {
      responseHeaders[key] = value
    },

    send(body, statusCode) {
      return new RestResponse({ body, statusCode, headers: responseHeaders })
    },

    sendResponse(response) {
      return Response.json(response.body, {
        status: response.statusCode,
        headers: response.headers,
      })
    },
  }
}
