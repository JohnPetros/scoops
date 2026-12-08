import type { PostalCodeAddress } from '#billing/domain/structures/postal-code-address.ts'
import type { RestResponse } from '#shared/responses/rest-response.ts'

export interface PostalCodeService {
  findAddress(postalCode: string): Promise<RestResponse<PostalCodeAddress>>
}
