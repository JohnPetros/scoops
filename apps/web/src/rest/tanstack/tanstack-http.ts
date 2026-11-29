import type { Http } from '@scoops/core/shared/interfaces'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import { isAllowedSessionCookie } from './tanstack-server-function-http'

type TanstackHttp = Http & {
  sendResponse(response: RestResponse): Response
}

export const TanstackHttp = (request: Request): TanstackHttp => {
  const responseHeaders = new Headers()

  return {
    getHeader(key) {
      return request.headers.get(key)
    },

    setHeader(key, value) {
      responseHeaders.delete(key)
      for (const headerValue of [value].flat()) responseHeaders.append(key, headerValue)
    },

    forwardSessionCookies(setCookies, apiOrigin) {
      const requestHost = request.headers.get('host')
      for (const cookie of setCookies) {
        if (isAllowedSessionCookie(cookie, apiOrigin, requestHost)) {
          responseHeaders.append('set-cookie', cookie)
        }
      }
    },

    send(body, statusCode) {
      return new RestResponse({ body, statusCode })
    },

    sendResponse(response) {
      return Response.json(response.body, {
        status: response.statusCode,
        headers: responseHeaders,
      })
    },
  }
}
