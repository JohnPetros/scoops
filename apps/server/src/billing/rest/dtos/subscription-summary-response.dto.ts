import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  BillingAccessPendingStatus,
  BillingPlanCode,
  SubscriptionStatus,
  type BillingAccessStatus,
  type SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'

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

  static from(summary: SubscriptionSummary): SubscriptionSummaryResponseDto {
    return Object.assign(new SubscriptionSummaryResponseDto(), summary)
  }
}
