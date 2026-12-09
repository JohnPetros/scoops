import { HTTP_STATUS_CODE } from '@scoops/core/shared/constants'
import { ServiceUnavailableError } from '@scoops/core/shared/domain/errors'
import type { RestResponse } from '@scoops/core/shared/responses/rest-response'

export function ensureBillingResponse<ResponseBody>(
  response: RestResponse<ResponseBody>,
): ResponseBody {
  if (response.statusCode === HTTP_STATUS_CODE.serviceUnavailable) {
    throw new ServiceUnavailableError()
  }

  if (response.isFailure || !response.isSuccessful) response.throwError()

  return response.body
}
