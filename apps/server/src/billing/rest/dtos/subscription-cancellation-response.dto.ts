import { ApiProperty } from '@nestjs/swagger'
import type { SubscriptionSummary } from '@scoops/core/billing/domain/structures'

type Cancellation = NonNullable<SubscriptionSummary['cancellation']>

export class SubscriptionCancellationResponseDto {
  @ApiProperty({ format: 'date-time' }) requestedAt!: Date
  @ApiProperty() requestedByName!: string
  @ApiProperty({ format: 'date-time' }) accessEndsAt!: Date

  static from(cancellation: Cancellation): SubscriptionCancellationResponseDto {
    return Object.assign(new SubscriptionCancellationResponseDto(), {
      requestedAt: cancellation.requestedAt,
      requestedByName: cancellation.requestedByName,
      accessEndsAt: cancellation.accessEndsAt,
    })
  }
}
