import type {
  BillingAccess,
  SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'
import type { BillingService as IBillingService } from '@scoops/core/billing/interfaces'
import type { RestClient } from '@scoops/core/shared/interfaces'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import { billingAccessMapper, subscriptionSummaryMapper } from '@/rest/mappers/billing'

export const BillingService = (restClient: RestClient): IBillingService => ({
  async getAccess() {
    const response = await restClient.get<unknown>('/subscriptions/access')
    if (!response.isSuccessful) return response as unknown as RestResponse<BillingAccess>
    return new RestResponse({
      body: billingAccessMapper(response.body),
      statusCode: response.statusCode,
      headers: response.headers,
    })
  },
  async getCurrentSubscription() {
    const response = await restClient.get<unknown>('/subscriptions/current')
    if (!response.isSuccessful) {
      return response as unknown as RestResponse<SubscriptionSummary>
    }
    return new RestResponse({
      body: subscriptionSummaryMapper(response.body),
      statusCode: response.statusCode,
      headers: response.headers,
    })
  },
})
