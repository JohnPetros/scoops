import type { Http } from '@scoops/core/shared/interfaces'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server'

export const TanstackServerFunctionHttp = (): Http => {
  return {
    getHeader(key) {
      return getRequestHeader(key) ?? null
    },

    setHeader(key, value) {
      setResponseHeader(key, value)
    },

    send(body, statusCode) {
      return new RestResponse({ body, statusCode })
    },
  }
}
