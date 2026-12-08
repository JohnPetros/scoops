import { ApiProperty } from '@nestjs/swagger'

export class BillingCheckoutResponseDto {
  @ApiProperty({ format: 'uri' }) checkoutUrl!: string

  static from({ checkoutUrl }: { checkoutUrl: string }): BillingCheckoutResponseDto {
    return Object.assign(new BillingCheckoutResponseDto(), { checkoutUrl })
  }
}
