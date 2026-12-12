import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  BillingAccessPendingStatus,
  BillingPlanCode,
  SubscriptionStatus,
  type BillingAccessStatus,
  type SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'

import { LatestBillingCheckoutResponseDto } from '@/billing/rest/dtos/latest-billing-checkout-response.dto'
import { PaymentMethodResponseDto } from '@/billing/rest/dtos/payment-method-response.dto'
import { SubscriptionCancellationResponseDto } from '@/billing/rest/dtos/subscription-cancellation-response.dto'

export class SubscriptionSummaryResponseDto {
  @ApiProperty({
    enum: [...Object.values(SubscriptionStatus), BillingAccessPendingStatus],
  })
  status!: BillingAccessStatus

  @ApiProperty({ enum: Object.values(BillingPlanCode) }) planCode!: BillingPlanCode
  @ApiProperty() planName!: string
  @ApiProperty() monthlyPrice!: number
  @ApiPropertyOptional({ format: 'date-time' }) trialStartedAt?: Date
  @ApiPropertyOptional({ format: 'date-time' }) trialEndsAt?: Date
  @ApiProperty() trialUsedByEmail!: boolean
  @ApiPropertyOptional({ format: 'date-time' }) currentPeriodStartedAt?: Date
  @ApiPropertyOptional({ format: 'date-time' }) currentPeriodEndsAt?: Date
  @ApiPropertyOptional({ type: () => PaymentMethodResponseDto })
  paymentMethod?: PaymentMethodResponseDto
  @ApiPropertyOptional({ type: () => LatestBillingCheckoutResponseDto })
  latestCheckout?: LatestBillingCheckoutResponseDto
  @ApiProperty() canCancel!: boolean
  @ApiPropertyOptional({ type: () => SubscriptionCancellationResponseDto })
  cancellation?: SubscriptionCancellationResponseDto

  static from(summary: SubscriptionSummary): SubscriptionSummaryResponseDto {
    const { paymentMethod, latestCheckout, cancellation, ...fields } = summary

    return Object.assign(new SubscriptionSummaryResponseDto(), {
      ...fields,
      paymentMethod: paymentMethod && PaymentMethodResponseDto.from(paymentMethod),
      latestCheckout:
        latestCheckout && LatestBillingCheckoutResponseDto.from(latestCheckout),
      cancellation:
        cancellation && SubscriptionCancellationResponseDto.from(cancellation),
    })
  }
}
