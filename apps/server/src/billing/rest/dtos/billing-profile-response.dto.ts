import { ApiProperty } from '@nestjs/swagger'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'

import { BillingAddressResponseDto } from '@/billing/rest/dtos/billing-address-response.dto'

export class BillingProfileResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string
  @ApiProperty({ format: 'uuid' }) establishmentId!: string
  @ApiProperty({ enum: Object.values(BillingHolderType) }) holderType!: BillingHolderType
  @ApiProperty() holderName!: string
  @ApiProperty() taxId!: string
  @ApiProperty() billingEmail!: string
  @ApiProperty() phone!: string
  @ApiProperty({ type: () => BillingAddressResponseDto })
  address!: BillingAddressResponseDto
  @ApiProperty({ format: 'date-time' }) createdAt!: Date
  @ApiProperty({ format: 'date-time' }) updatedAt!: Date

  static from(profile: BillingProfile): BillingProfileResponseDto {
    return Object.assign(new BillingProfileResponseDto(), {
      id: profile.id,
      establishmentId: profile.establishmentId,
      holderType: profile.holderType,
      holderName: profile.holderName,
      taxId: profile.taxId,
      billingEmail: profile.billingEmail,
      phone: profile.phone,
      address: BillingAddressResponseDto.from(profile.address),
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    })
  }
}
