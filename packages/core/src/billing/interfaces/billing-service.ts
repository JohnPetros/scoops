import type { BillingAccess } from '#billing/domain/structures/billing-access.ts'
import type { SubscriptionSummary } from '#billing/domain/structures/subscription-summary.ts'
import type { RestResponse } from '#shared/responses/rest-response.ts'

export interface BillingService {
  getAccess(): Promise<RestResponse<BillingAccess>>
  getCurrentSubscription(): Promise<RestResponse<SubscriptionSummary>>
}
