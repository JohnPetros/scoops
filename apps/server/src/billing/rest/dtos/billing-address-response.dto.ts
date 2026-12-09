import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  BrazilianState,
  type BillingAddress,
} from '@scoops/core/billing/domain/structures'

export class BillingAddressResponseDto {
  @ApiProperty() postalCode!: string
  @ApiProperty() street!: string
  @ApiProperty() number!: string
  @ApiPropertyOptional() complement?: string
  @ApiProperty() neighborhood!: string
  @ApiProperty() city!: string
  @ApiProperty({ enum: Object.values(BrazilianState) }) state!: BrazilianState
  @ApiProperty({ enum: ['BR'] }) country!: 'BR'

  static from(address: BillingAddress): BillingAddressResponseDto {
    return Object.assign(new BillingAddressResponseDto(), {
      postalCode: address.postalCode,
      street: address.street,
      number: address.number,
      complement: address.complement,
      neighborhood: address.neighborhood,
      city: address.city,
      state: address.state,
      country: address.country,
    })
  }
}
