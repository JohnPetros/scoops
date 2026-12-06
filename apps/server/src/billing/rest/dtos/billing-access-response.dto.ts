import { ApiProperty } from '@nestjs/swagger'
import {
  BillingAccessLevel,
  BillingAccessPendingStatus,
  SubscriptionStatus,
  type BillingAccess,
  type BillingAccessStatus,
} from '@scoops/core/billing/domain/structures'

export class BillingAccessResponseDto {
  @ApiProperty({ enum: Object.values(BillingAccessLevel) }) level!: BillingAccessLevel

  @ApiProperty({
    enum: [...Object.values(SubscriptionStatus), BillingAccessPendingStatus],
  })
  status!: BillingAccessStatus

  static from(access: BillingAccess): BillingAccessResponseDto {
    return Object.assign(new BillingAccessResponseDto(), {
      level: access.level,
      status: access.status,
    })
  }
}
