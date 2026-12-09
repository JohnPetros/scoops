import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  BillingCheckoutStatus,
  PaymentMethodType,
  type SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'

type LatestCheckout = NonNullable<SubscriptionSummary['latestCheckout']>

export class LatestBillingCheckoutResponseDto {
  @ApiProperty({ enum: Object.values(BillingCheckoutStatus) })
  status!: BillingCheckoutStatus
  @ApiProperty({ enum: Object.values(PaymentMethodType) })
  paymentMethod!: PaymentMethodType
  @ApiProperty({ format: 'date-time' }) expiresAt!: Date
  @ApiPropertyOptional({ format: 'uri' }) url?: string

  static from(checkout: LatestCheckout): LatestBillingCheckoutResponseDto {
    return Object.assign(new LatestBillingCheckoutResponseDto(), {
      status: checkout.status,
      paymentMethod: checkout.paymentMethod,
      expiresAt: checkout.expiresAt,
      url: checkout.url,
    })
  }
}
