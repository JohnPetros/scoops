import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import type {
  BillingAccess,
  SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'
import type { BillingService as IBillingService } from '@scoops/core/billing/interfaces'
import type { RestClient } from '@scoops/core/shared/interfaces'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'

import {
  billingAccessMapper,
  billingCheckoutMapper,
  billingProfileMapper,
  subscriptionSummaryMapper,
} from '@/rest/mappers/billing'

function mapSubscriptionSummaryResponse(response: RestResponse<unknown>) {
  if (!response.isSuccessful) {
    return response as unknown as RestResponse<SubscriptionSummary>
  }

  return new RestResponse({
    body: subscriptionSummaryMapper(response.body),
    statusCode: response.statusCode,
    headers: response.headers,
  })
}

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
    return mapSubscriptionSummaryResponse(response)
  },
  async getBillingProfile() {
    const response = await restClient.get<unknown>('/billing-profile')
    if (!response.isSuccessful) return response as unknown as RestResponse<BillingProfile>
    return new RestResponse({
      body: billingProfileMapper(response.body),
      statusCode: response.statusCode,
      headers: response.headers,
    })
  },
  async saveBillingProfile(profile) {
    const response = await restClient.put<unknown>('/billing-profile', profile)
    if (!response.isSuccessful) return response as unknown as RestResponse<BillingProfile>
    return new RestResponse({
      body: billingProfileMapper(response.body),
      statusCode: response.statusCode,
      headers: response.headers,
    })
  },
  async startCheckout(input) {
    const response = await restClient.post<unknown>('/subscriptions/checkout', input)
    if (!response.isSuccessful) {
      return response as unknown as RestResponse<{ checkoutUrl: string }>
    }
    return new RestResponse({
      body: billingCheckoutMapper(response.body),
      statusCode: response.statusCode,
      headers: response.headers,
    })
  },
  async cancelSubscription(input) {
    const response = await restClient.post<unknown>('/subscriptions/cancellation', input)
    return mapSubscriptionSummaryResponse(response)
  },
  async resumeSubscription() {
    const response = await restClient.delete<unknown>('/subscriptions/cancellation')
    return mapSubscriptionSummaryResponse(response)
  },
})
