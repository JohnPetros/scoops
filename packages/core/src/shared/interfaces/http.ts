import type { RestResponse } from '#shared/responses/rest-response.ts'

// The request and response surface a web controller uses. Add methods, such as
// reading the body or route params, when a controller first needs them.
export interface Http {
  getHeader(key: string): string | null
  setHeader(key: string, value: string | string[]): void
  forwardSessionCookies(setCookies: string[], apiOrigin: string): void
  send(body?: unknown, statusCode?: number): RestResponse
}
