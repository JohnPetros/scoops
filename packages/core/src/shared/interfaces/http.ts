import type { RestResponse } from '#shared/responses/rest-response.ts'

// The request and response surface a web controller uses. Add methods, such as
// reading the body or route params, when a controller first needs them.
export interface Http {
  setHeader(key: string, value: string): void
  send(body?: unknown, statusCode?: number): RestResponse
}
