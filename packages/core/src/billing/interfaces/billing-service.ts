import type {
  BillingProfile,
  BillingProfileUpdate,
} from '#billing/domain/entities/billing-profile.ts'
import type { BillingAccess } from '#billing/domain/structures/billing-access.ts'
import type { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import type { SubscriptionCancellationReason } from '#billing/domain/structures/subscription-cancellation-reason.ts'
import type { SubscriptionSummary } from '#billing/domain/structures/subscription-summary.ts'
import type { RestResponse } from '#shared/responses/rest-response.ts'

export interface BillingService {
  getAccess(): Promise<RestResponse<BillingAccess>>
  getCurrentSubscription(): Promise<RestResponse<SubscriptionSummary>>
  getBillingProfile(): Promise<RestResponse<BillingProfile>>
  saveBillingProfile(
    profile: Required<BillingProfileUpdate>,
  ): Promise<RestResponse<BillingProfile>>
  startCheckout(input: {
    paymentMethod: PaymentMethodType
    termsAccepted: true
  }): Promise<RestResponse<{ checkoutUrl: string }>>
  cancelSubscription(input: {
    reason?: SubscriptionCancellationReason
  }): Promise<RestResponse<SubscriptionSummary>>
  resumeSubscription(): Promise<RestResponse<SubscriptionSummary>>
}
