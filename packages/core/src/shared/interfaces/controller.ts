import type { RestResponse } from '#shared/responses/rest-response.ts'
import type { Http } from '#shared/interfaces/http.ts'

export interface Controller {
  handle(http: Http): Promise<RestResponse>
}
